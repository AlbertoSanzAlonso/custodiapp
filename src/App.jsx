import { useState, useEffect } from 'react';
import CalendarTab, { getAlternatingWeekendCustody } from './components/CalendarTab.jsx';
import PaymentsTab from './components/PaymentsTab.jsx';
import { supabase, isSupabaseConfigured } from './lib/supabase.js';

const STORAGE_KEY = 'noapp_custody_v1';
const USER_KEY = 'noapp_current_user';

function generateDefaultWeekends() {
  const days = {};
  for (let year = 2026; year <= 2027; year++) {
    for (let month = 0; month < 12; month++) {
      const daysInMonth = new Date(year, month + 1, 0).getDate();
      for (let day = 1; day <= daysInMonth; day++) {
        const custody = getAlternatingWeekendCustody(year, month, day);
        if (custody) {
          const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
          days[key] = { custody };
        }
      }
    }
  }
  return days;
}

function loadInitialState() {
  const defaultWeekends = generateDefaultWeekends();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        days: { ...defaultWeekends, ...(parsed.days || {}) },
        payments: Array.isArray(parsed.payments) ? parsed.payments : [],
        changeRequests: Array.isArray(parsed.changeRequests) ? parsed.changeRequests : []
      };
    }
  } catch (e) {
    console.error('Error cargando datos:', e);
  }
  return { days: defaultWeekends, payments: [], changeRequests: [] };
}

export default function App() {
  const [activeTab, setActiveTab] = useState('calendar');
  const [data, setData] = useState(loadInitialState);
  const [currentUser, setCurrentUser] = useState(() => localStorage.getItem(USER_KEY) || 'me');

  useEffect(() => {
    localStorage.setItem(USER_KEY, currentUser);
  }, [currentUser]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error('Error guardando datos:', e);
    }
  }, [data]);

  // Cargar datos compartidos desde Supabase si está configurado
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    async function fetchRemote() {
      const [daysRes, reqsRes, payRes] = await Promise.all([
        supabase.from('custody_days').select('*'),
        supabase.from('change_requests').select('*').order('created_at', { ascending: false }),
        supabase.from('payments').select('*').order('date', { ascending: false })
      ]);

      setData((prev) => {
        const nextDays = { ...prev.days };
        if (daysRes.data) {
          daysRes.data.forEach((row) => {
            if (!row.custody && !row.note) {
              delete nextDays[row.date_key];
            } else {
              nextDays[row.date_key] = {
                ...(row.custody ? { custody: row.custody } : {}),
                ...(row.note ? { note: row.note } : {})
              };
            }
          });
        }

        const nextReqs = reqsRes.data
          ? reqsRes.data.map((r) => ({
              id: r.id,
              dateKey: r.date_key,
              targetCustody: r.target_custody,
              proposedBy: r.proposed_by,
              approvals: { me: Boolean(r.approved_me), mom: Boolean(r.approved_mom) },
              createdAt: r.created_at
            }))
          : prev.changeRequests;

        const nextPayments = payRes.data
          ? payRes.data.map((p) => ({
              id: p.id,
              date: p.date,
              amount: Number(p.amount),
              concept: p.concept,
              status: p.status,
              note: p.note || ''
            }))
          : prev.payments;

        return { days: nextDays, changeRequests: nextReqs, payments: nextPayments };
      });
    }

    fetchRemote();
  }, []);

  const handleUpdateDay = (dateKey, custody, note) => {
    setData((prev) => {
      const nextDays = { ...prev.days };
      if (!custody && !note) {
        delete nextDays[dateKey];
      } else {
        const entry = {};
        if (custody) entry.custody = custody;
        if (note) entry.note = note;
        nextDays[dateKey] = entry;
      }
      return { ...prev, days: nextDays };
    });
    if (isSupabaseConfigured && supabase) {
      supabase.from('custody_days').upsert({
        date_key: dateKey,
        custody: custody || null,
        note: note || null,
        updated_at: new Date().toISOString()
      });
    }
  };

  const handleProposeChange = (dateKey, targetCustody) => {
    const req = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      dateKey,
      targetCustody,
      proposedBy: currentUser,
      approvals: {
        me: currentUser === 'me',
        mom: currentUser === 'mom'
      },
      createdAt: new Date().toISOString()
    };
    setData((prev) => ({
      ...prev,
      changeRequests: [req, ...(prev.changeRequests || [])]
    }));
    if (isSupabaseConfigured && supabase) {
      supabase.from('change_requests').insert({
        id: req.id,
        date_key: req.dateKey,
        target_custody: req.targetCustody,
        proposed_by: req.proposedBy,
        approved_me: req.approvals.me,
        approved_mom: req.approvals.mom,
        created_at: req.createdAt
      });
    }
  };

  const handleApproveChange = (id) => {
    setData((prev) => {
      const target = (prev.changeRequests || []).find((r) => r.id === id);
      if (!target) return prev;

      const nextApprovals = { ...target.approvals, [currentUser]: true };
      const bothApproved = nextApprovals.me && nextApprovals.mom;

      if (bothApproved) {
        const nextDays = { ...prev.days };
        const existing = nextDays[target.dateKey] || {};
        if (!target.targetCustody && !existing.note) {
          delete nextDays[target.dateKey];
        } else {
          nextDays[target.dateKey] = {
            ...existing,
            ...(target.targetCustody ? { custody: target.targetCustody } : {})
          };
          if (!target.targetCustody) delete nextDays[target.dateKey].custody;
        }
        if (isSupabaseConfigured && supabase) {
          supabase.from('custody_days').upsert({
            date_key: target.dateKey,
            custody: target.targetCustody || null,
            note: existing.note || null,
            updated_at: new Date().toISOString()
          });
          supabase.from('change_requests').delete().eq('id', id);
        }
        return {
          ...prev,
          days: nextDays,
          changeRequests: prev.changeRequests.filter((r) => r.id !== id)
        };
      }

      if (isSupabaseConfigured && supabase) {
        supabase
          .from('change_requests')
          .update({ approved_me: nextApprovals.me, approved_mom: nextApprovals.mom })
          .eq('id', id);
      }
      return {
        ...prev,
        changeRequests: prev.changeRequests.map((r) =>
          r.id === id ? { ...r, approvals: nextApprovals } : r
        )
      };
    });
  };

  const handleRejectChange = (id) => {
    setData((prev) => ({
      ...prev,
      changeRequests: (prev.changeRequests || []).filter((r) => r.id !== id)
    }));
    if (isSupabaseConfigured && supabase) {
      supabase.from('change_requests').delete().eq('id', id);
    }
  };

  const handleAddPayment = (payment) => {
    setData((prev) => ({
      ...prev,
      payments: [...prev.payments, payment]
    }));
    if (isSupabaseConfigured && supabase) {
      supabase.from('payments').insert({
        id: payment.id,
        date: payment.date,
        amount: payment.amount,
        concept: payment.concept,
        status: payment.status,
        note: payment.note || ''
      });
    }
  };

  const handleTogglePaymentStatus = (id) => {
    setData((prev) => {
      const nextPayments = prev.payments.map((p) =>
        p.id === id ? { ...p, status: p.status === 'paid' ? 'pending' : 'paid' } : p
      );
      const updated = nextPayments.find((p) => p.id === id);
      if (updated && isSupabaseConfigured && supabase) {
        supabase.from('payments').update({ status: updated.status }).eq('id', id);
      }
      return { ...prev, payments: nextPayments };
    });
  };

  const handleDeletePayment = (id) => {
    setData((prev) => ({
      ...prev,
      payments: prev.payments.filter((p) => p.id !== id)
    }));
    if (isSupabaseConfigured && supabase) {
      supabase.from('payments').delete().eq('id', id);
    }
  };

  const handleExportJson = () => {
    const today = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `registro-familiar-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(ev.target.result);
        if (parsed && typeof parsed === 'object') {
          setData({
            days: parsed.days || {},
            payments: Array.isArray(parsed.payments) ? parsed.payments : []
          });
          alert('Copia de seguridad restaurada correctamente.');
        }
      } catch {
        alert('El archivo seleccionado no es válido.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="header-title">
          <h1>NOAPP</h1>
          <p className="subtitle">Calendario de custodia y control de manutención</p>
        </div>
        <div className="header-actions">
          <div className="user-switcher" role="group" aria-label="Usuario conectado">
            <span className="user-label">Conectado:</span>
            <button
              className={`btn btn-sm ${currentUser === 'me' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setCurrentUser('me')}
            >
              Alberto
            </button>
            <button
              className={`btn btn-sm ${currentUser === 'mom' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setCurrentUser('mom')}
            >
              Anabel
            </button>
          </div>
          <button className="btn btn-secondary" onClick={handleExportJson} title="Descargar copia de seguridad">
            Exportar JSON
          </button>
          <label className="btn btn-secondary" title="Restaurar copia de seguridad">
            Importar JSON
            <input type="file" accept=".json" hidden onChange={handleImportJson} />
          </label>
        </div>
      </header>

      <nav className="tabs">
        <button
          className={`tab-btn ${activeTab === 'calendar' ? 'active' : ''}`}
          onClick={() => setActiveTab('calendar')}
        >
          Calendario de Días
        </button>
        <button
          className={`tab-btn ${activeTab === 'payments' ? 'active' : ''}`}
          onClick={() => setActiveTab('payments')}
        >
          Pagos de Manutención
        </button>
      </nav>

      {activeTab === 'calendar' ? (
        <CalendarTab
          days={data.days}
          onUpdateDay={handleUpdateDay}
          currentUser={currentUser}
          changeRequests={data.changeRequests || []}
          onProposeChange={handleProposeChange}
          onApproveChange={handleApproveChange}
          onRejectChange={handleRejectChange}
        />
      ) : (
        <PaymentsTab
          payments={data.payments}
          onAddPayment={handleAddPayment}
          onToggleStatus={handleTogglePaymentStatus}
          onDeletePayment={handleDeletePayment}
        />
      )}
    </div>
  );
}
