import { useState, useEffect } from 'react';
import CalendarTab, { getAlternatingWeekendCustody } from './components/CalendarTab.jsx';
import PaymentsTab from './components/PaymentsTab.jsx';
import EventsTab from './components/EventsTab.jsx';
import AuthScreen from './components/AuthScreen.jsx';
import InviteModal from './components/InviteModal.jsx';
import SettingsModal, { DEFAULT_SETTINGS } from './components/SettingsModal.jsx';
import { supabase, isSupabaseConfigured } from './lib/supabase.js';
import ProposalDetailModal from './components/ProposalDetailModal.jsx';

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
        changeRequests: Array.isArray(parsed.changeRequests) ? parsed.changeRequests : [],
        changeHistory: Array.isArray(parsed.changeHistory) ? parsed.changeHistory : [],
        events: Array.isArray(parsed.events) ? parsed.events : []
      };
    }
  } catch (e) {
    console.error('Error cargando datos:', e);
  }
  return { days: defaultWeekends, payments: [], changeRequests: [], changeHistory: [], events: [] };
}

export default function App() {
  const [activeTab, setActiveTab] = useState('calendar');
  const [data, setData] = useState(loadInitialState);
  const [currentUser, setCurrentUser] = useState(() => localStorage.getItem(USER_KEY) || 'me');

  // Estado de autenticación con Supabase
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [membership, setMembership] = useState(null); // { family_id, role, display_name }
  const [membershipLoading, setMembershipLoading] = useState(isSupabaseConfigured);
  const [familyName, setFamilyName] = useState('');
  const [selectedRole, setSelectedRole] = useState('me');
  const [familyError, setFamilyError] = useState('');
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [detailItem, setDetailItem] = useState(null);
  const [canInvite, setCanInvite] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showRequestsModal, setShowRequestsModal] = useState(false);
  const [quickModal, setQuickModal] = useState(null); // { type: 'event' | 'payment', dateKey }
  const [quickEventPhoto, setQuickEventPhoto] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [dismissedNotices, setDismissedNotices] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('noapp_dismissed_notices') || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    localStorage.setItem('noapp_dismissed_notices', JSON.stringify(dismissedNotices));
  }, [dismissedNotices]);
  const settingsKey = membership?.family_id ? `noapp_settings_${membership.family_id}` : 'noapp_settings_v1';
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(settingsKey);
      setSettings(saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS);
    } catch {
      setSettings(DEFAULT_SETTINGS);
    }
  }, [settingsKey]);

  useEffect(() => {
    localStorage.setItem(settingsKey, JSON.stringify(settings));
  }, [settings, settingsKey]);

  const pendingSettingsKey = membership?.family_id ? `noapp_pending_settings_${membership.family_id}` : 'noapp_pending_settings_v1';
  const [pendingSettings, setPendingSettings] = useState(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(pendingSettingsKey);
      setPendingSettings(saved ? JSON.parse(saved) : null);
    } catch {
      setPendingSettings(null);
    }
  }, [pendingSettingsKey]);

  useEffect(() => {
    if (pendingSettings) {
      localStorage.setItem(pendingSettingsKey, JSON.stringify(pendingSettings));
    } else {
      localStorage.removeItem(pendingSettingsKey);
    }
  }, [pendingSettings, pendingSettingsKey]);

  const syncFamilySettings = (nextSettings, nextPending) => {
    if (!isSupabaseConfigured || !supabase || !membership?.family_id) return;
    const payload = {};
    if (nextSettings !== undefined) payload.settings = nextSettings;
    if (nextPending !== undefined) payload.pending_settings = nextPending;
    supabase.from('families').update(payload).eq('id', membership.family_id).then(({ error }) => {
      if (error) console.error('Error guardando configuración en Supabase:', error);
    });
  };

  const handleProposeSettings = (newSettings) => {
    setSettings(newSettings);
    setPendingSettings(null);
    syncFamilySettings(newSettings, null);
  };

  const handleApproveSettings = () => {
    if (!pendingSettings) return;
    const nextApprovals = { ...pendingSettings.approvals, [currentUser]: true };
    if (nextApprovals.me && nextApprovals.mom) {
      setSettings(pendingSettings.settings);
      setPendingSettings(null);
      syncFamilySettings(pendingSettings.settings, null);
    } else {
      const nextPending = { ...pendingSettings, approvals: nextApprovals };
      setPendingSettings(nextPending);
      syncFamilySettings(undefined, nextPending);
    }
  };

  const inviteToken = new URLSearchParams(window.location.search).get('invite');

  useEffect(() => {
    localStorage.setItem(USER_KEY, currentUser);
  }, [currentUser]);

  useEffect(() => {
    if (!membership) return;
    if (membership.role === 'parent1' || membership.role === 'me') {
      setCurrentUser('me');
    } else if (membership.role === 'parent2' || membership.role === 'mom') {
      setCurrentUser('mom');
    } else if (membership.display_name) {
      const dn = membership.display_name.toLowerCase();
      const p1 = (settings.parent1Name || 'alberto').toLowerCase().split(' ')[0];
      const p2 = (settings.parent2Name || 'anabel').toLowerCase().split(' ')[0];
      if (dn.includes(p2)) setCurrentUser('mom');
      else if (dn.includes(p1)) setCurrentUser('me');
    }
  }, [membership, settings.parent1Name, settings.parent2Name]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.error('Error guardando datos:', e);
    }
  }, [data]);

  // Escuchar sesión de Supabase Auth
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      setAuthLoading(false);
    });

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Cargar membresía de familia o aceptar invitación
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !session?.user) {
      setMembership(null);
      setCanInvite(false);
      setMembershipLoading(false);
      return;
    }

    setMembershipLoading(true);
    async function loadOrAcceptInvite() {
      try {
        const userId = session.user.id;
        const displayName = session.user.user_metadata?.display_name || session.user.email?.split('@')[0] || 'Padre/Madre';

        // 1. Si hay token de invitación en la URL, aceptarla
        if (inviteToken) {
          const { data: inv } = await supabase
            .from('family_invitations')
            .select('*')
            .eq('token', inviteToken)
            .eq('status', 'pending')
            .maybeSingle();

          if (inv) {
            await supabase.from('family_members').upsert({
              family_id: inv.family_id,
              user_id: userId,
              role: inv.role,
              display_name: displayName,
              email: session.user.email
            });
            await supabase.from('family_invitations').update({ status: 'accepted' }).eq('id', inv.id);
            window.history.replaceState({}, '', window.location.pathname);
          }
        }

        // 2. Buscar membresía actual
        const { data: member } = await supabase
          .from('family_members')
          .select('*')
          .eq('user_id', userId)
          .maybeSingle();

        if (member) {
          setMembership(member);
          setCurrentUser(member.role);
          const { count } = await supabase
            .from('family_members')
            .select('user_id', { count: 'exact', head: true })
            .eq('family_id', member.family_id);
          setCanInvite(!inviteToken && (count === null || count < 2));
          if (inviteToken) {
            const isAlbertoAnabel =
              settings.parent1Name?.toLowerCase() === 'alberto' &&
              settings.parent2Name?.toLowerCase() === 'anabel';
            if (!isAlbertoAnabel) {
              setShowSettingsModal(true);
            }
          }
        }
      } finally {
        setMembershipLoading(false);
      }
    }

    loadOrAcceptInvite();
  }, [session, inviteToken]);

  const [partnerJoinedNotice, setPartnerJoinedNotice] = useState(null);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !membership?.family_id) return;
    const fid = membership.family_id;

    const refreshCanInvite = async (payload) => {
      const { data: members, count } = await supabase
        .from('family_members')
        .select('user_id, email', { count: 'exact' })
        .eq('family_id', fid);
      if (count !== null) {
        setCanInvite(!inviteToken && count < 2);
      }
      const partner = members?.find((m) => m.user_id !== session?.user?.id);
      if (partner?.email) {
        localStorage.setItem('noapp_partner_email', partner.email);
      }
      if (payload?.eventType === 'INSERT' && payload?.new?.user_id && payload.new.user_id !== session?.user?.id) {
        const name = payload.new.display_name || payload.new.email || 'El otro progenitor';
        setPartnerJoinedNotice(`✅ ${name} ha aceptado la invitación y se ha unido a la familia.`);
      }
    };

    const channel = supabase
      .channel(`family_members_${fid}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'family_members', filter: `family_id=eq.${fid}` },
        refreshCanInvite
      )
      .subscribe();

    window.addEventListener('focus', refreshCanInvite);
    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener('focus', refreshCanInvite);
    };
  }, [membership?.family_id, inviteToken, session?.user?.id]);

  // Cargar datos compartidos de la familia desde Supabase
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !membership?.family_id) return;

    async function fetchRemote() {
      const fid = membership.family_id;
      const [daysRes, reqsRes, payRes, famRes] = await Promise.all([
        supabase.from('custody_days').select('*').eq('family_id', fid),
        supabase.from('change_requests').select('*').eq('family_id', fid).order('created_at', { ascending: false }),
        supabase.from('payments').select('*').eq('family_id', fid).order('date', { ascending: false }),
        supabase.from('families').select('settings, pending_settings').eq('id', fid).single()
      ]);

      if (!famRes.error && famRes.data) {
        if (famRes.data.settings) {
          setSettings({ ...DEFAULT_SETTINGS, ...famRes.data.settings });
        }
        if (famRes.data.pending_settings !== undefined) {
          setPendingSettings(famRes.data.pending_settings || null);
        }
      }

      setData((prev) => {
        const nextDays = !daysRes.error && daysRes.data ? {} : { ...prev.days };
        if (!daysRes.error && daysRes.data) {
          daysRes.data.forEach((row) => {
            if (row.custody || row.note || row.photo) {
              nextDays[row.date_key] = {
                ...(row.custody ? { custody: row.custody } : {}),
                ...(row.note ? { note: row.note } : {}),
                ...(row.photo ? { photo: row.photo } : {})
              };
            }
          });
        }

        const nextReqs = reqsRes.data
          ? reqsRes.data.map((r) => ({
              id: r.id,
              dateKey: r.date_key,
              targetCustody: r.target_custody,
              compensationType: r.compensation_type || 'owed',
              exchangeDate: r.exchange_date || null,
              reason: r.reason || '',
              proposedBy: r.proposed_by,
              approvals: { me: Boolean(r.approved_me), mom: Boolean(r.approved_mom) },
              createdAt: r.created_at
            }))
          : prev.changeRequests;

        const nextPayments = payRes.data
          ? payRes.data.map((p) => {
              const prevMatch = prev.payments.find((x) => x.id === p.id);
              return {
                id: p.id,
                date: p.date,
                amount: Number(p.amount),
                concept: p.concept,
                status: p.status,
                note: p.note || '',
                createdBy: p.created_by || prevMatch?.createdBy || 'me',
                confirmedByReceiver: p.confirmed_by_receiver !== undefined ? Boolean(p.confirmed_by_receiver) : Boolean(prevMatch?.confirmedByReceiver)
              };
            })
          : prev.payments;

        return { ...prev, days: nextDays, changeRequests: nextReqs, payments: nextPayments };
      });
    }

    fetchRemote();
  }, [membership?.family_id]);

  const handleCreateFamily = async (e) => {
    e.preventDefault();
    setFamilyError('');
    if (!supabase || !session?.user) return;
    const name = familyName.trim() || 'Mi Familia';
    const displayName = session.user.user_metadata?.display_name || session.user.email?.split('@')[0] || 'Padre/Madre';

    const { data: fam, error } = await supabase
      .from('families')
      .insert({ name, created_by: session.user.id })
      .select()
      .single();

    if (error) {
      setFamilyError(error.message || 'Error al crear la familia');
      return;
    }

    if (fam) {
      const member = {
        family_id: fam.id,
        user_id: session.user.id,
        role: selectedRole,
        display_name: displayName,
        email: session.user.email
      };
      const { error: memberError } = await supabase.from('family_members').insert(member);
      if (memberError) {
        setFamilyError(memberError.message || 'Error al unir miembro a la familia');
        return;
      }
      setMembership(member);
      setCanInvite(true);
      setCurrentUser(selectedRole);
      setShowSettingsModal(true);
    }
  };

  const handleUpdateDay = (dateKey, custody, note, photo) => {
    setData((prev) => {
      const nextDays = { ...prev.days };
      const finalPhoto = photo !== undefined ? photo : prev.days[dateKey]?.photo;
      if (!custody && !note && !finalPhoto) {
        delete nextDays[dateKey];
      } else {
        const entry = {};
        if (custody) entry.custody = custody;
        if (note) entry.note = note;
        if (finalPhoto) entry.photo = finalPhoto;
        nextDays[dateKey] = entry;
      }
      return { ...prev, days: nextDays };
    });
    if (isSupabaseConfigured && supabase && membership?.family_id) {
      const finalPhoto = photo !== undefined ? photo : data.days[dateKey]?.photo;
      supabase.from('custody_days').upsert({
        family_id: membership.family_id,
        date_key: dateKey,
        custody: custody || null,
        note: note || null,
        photo: finalPhoto || null,
        updated_at: new Date().toISOString()
      }).then(({ error }) => {
        if (error) console.error('Error guardando día en Supabase:', error);
      });
    }
  };

  const handleProposeChange = ({ dateKey, targetCustody, compensationType = 'owed', exchangeDate = null, reason = '' }) => {
    const req = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      dateKey,
      targetCustody,
      compensationType,
      exchangeDate,
      reason,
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
    if (isSupabaseConfigured && supabase && membership?.family_id) {
      supabase.from('change_requests').insert({
        id: req.id,
        family_id: membership.family_id,
        date_key: req.dateKey,
        target_custody: req.targetCustody,
        compensation_type: req.compensationType,
        exchange_date: req.exchangeDate,
        reason: req.reason,
        proposed_by: req.proposedBy,
        approved_me: req.approvals.me,
        approved_mom: req.approvals.mom,
        created_at: req.createdAt
      }).then(({ error }) => {
        if (error) {
          console.error('Error guardando solicitud en Supabase:', error);
          alert('No se pudo guardar la solicitud en Supabase: ' + error.message);
        }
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
          nextDays[target.dateKey] = { modified: true, changeId: target.id };
        } else {
          nextDays[target.dateKey] = {
            ...existing,
            modified: true,
            changeId: target.id,
            ...(target.targetCustody ? { custody: target.targetCustody } : {})
          };
          if (!target.targetCustody) delete nextDays[target.dateKey].custody;
        }

        // Si es intercambio directo, asignar el día intercambiado al otro progenitor y marcarlo como parte del mismo cambio
        if (target.compensationType === 'swap' && target.exchangeDate) {
          const swapOwner = target.targetCustody === 'me' ? 'mom' : 'me';
          const exExisting = nextDays[target.exchangeDate] || {};
          nextDays[target.exchangeDate] = {
            ...exExisting,
            custody: swapOwner,
            modified: true,
            changeId: target.id
          };
        }

        const historyEntry = {
          id: target.id,
          dateKey: target.dateKey,
          targetCustody: target.targetCustody,
          compensationType: target.compensationType || 'owed',
          exchangeDate: target.exchangeDate || null,
          reason: target.reason || '',
          proposedBy: target.proposedBy,
          approvedAt: new Date().toISOString(),
          returned: target.compensationType === 'swap'
        };

        if (isSupabaseConfigured && supabase && membership?.family_id) {
          supabase.from('custody_days').upsert({
            family_id: membership.family_id,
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
          changeRequests: prev.changeRequests.filter((r) => r.id !== id),
          changeHistory: [historyEntry, ...(prev.changeHistory || [])]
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

  const handleMarkReturned = (id) => {
    setData((prev) => ({
      ...prev,
      changeHistory: (prev.changeHistory || []).map((h) =>
        h.id === id ? { ...h, returned: !h.returned } : h
      )
    }));
  };

  const handleRejectChange = async (id) => {
    setData((prev) => ({
      ...prev,
      changeRequests: (prev.changeRequests || []).filter((r) => r.id !== id)
    }));
    if (isSupabaseConfigured && supabase) {
      let query = supabase.from('change_requests').delete().eq('id', id);
      if (membership?.family_id) {
        query = query.eq('family_id', membership.family_id);
      }
      const { error } = await query;
      if (error) {
        console.error('Error eliminando solicitud en Supabase:', error);
        alert('No se pudo eliminar la solicitud en Supabase: ' + error.message);
      }
    }
  };

  const handleAddPayment = (payment) => {
    const validId = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : payment.id;
    const newPayment = {
      ...payment,
      id: validId,
      createdBy: currentUser,
      confirmedByReceiver: false
    };
    setData((prev) => ({
      ...prev,
      payments: [...prev.payments, newPayment]
    }));
    if (isSupabaseConfigured && supabase && membership?.family_id) {
      supabase.from('payments').insert({
        id: newPayment.id,
        family_id: membership.family_id,
        date: newPayment.date,
        amount: newPayment.amount,
        concept: newPayment.concept,
        status: newPayment.status,
        note: newPayment.note || ''
      }).then(({ error }) => {
        if (error) console.error('Error guardando pago en Supabase:', error);
      });
    }
  };

  const handleConfirmPayment = (id) => {
    setData((prev) => ({
      ...prev,
      payments: prev.payments.map((p) =>
        p.id === id ? { ...p, confirmedByReceiver: true } : p
      )
    }));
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

  const handleDeletePayment = async (id) => {
    setData((prev) => ({
      ...prev,
      payments: prev.payments.filter((p) => p.id !== id)
    }));
    if (isSupabaseConfigured && supabase) {
      let query = supabase.from('payments').delete().eq('id', id);
      if (membership?.family_id) {
        query = query.eq('family_id', membership.family_id);
      }
      const { error } = await query;
      if (error) {
        console.error('Error eliminando pago en Supabase:', error);
        alert('No se pudo eliminar el pago en Supabase: ' + error.message);
      }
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
            payments: Array.isArray(parsed.payments) ? parsed.payments : [],
            changeRequests: Array.isArray(parsed.changeRequests) ? parsed.changeRequests : []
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

  // Si Supabase está configurado: mostrar AuthScreen si no hay sesión, o Crear Familia si no tiene familia aún
  if (isSupabaseConfigured) {
    if (authLoading || (session && membershipLoading)) {
      return <div className="auth-container"><p>Cargando...</p></div>;
    }
    if (!session) {
      return <AuthScreen inviteToken={inviteToken} />;
    }
    if (!membership) {
      return (
        <div className="auth-container">
          <div className="auth-card">
            <h1>Configura tu familia</h1>
            <p className="subtitle">Crea tu espacio compartido y luego invita al otro progenitor.</p>
            <form onSubmit={handleCreateFamily} className="auth-form">
              <div className="form-group">
                <label htmlFor="family-name">Nombre de la familia</label>
                <input
                  id="family-name"
                  type="text"
                  placeholder="Ej. Familia Sanz"
                  value={familyName}
                  onChange={(e) => setFamilyName(e.target.value)}
                  required
                />
              </div>
              <div className="form-group">
                <label htmlFor="family-role">Tu rol en el calendario</label>
                <select id="family-role" value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)}>
                  <option value="me">Alberto (Progenitor 1)</option>
                  <option value="mom">Anabel (Progenitor 2)</option>
                </select>
              </div>
              {familyError && <p className="auth-error">{familyError}</p>}
              <button type="submit" className="btn btn-primary">Crear espacio familiar</button>
            </form>
            <button type="button" className="btn-link" onClick={() => supabase.auth.signOut()}>
              Cerrar sesión
            </button>
          </div>
        </div>
      );
    }
  }

  return (
    <div className="app-container">
      {settings.backgroundImage && (
        <div
          className="watermark-bg"
          style={{ backgroundImage: `url(${settings.backgroundImage})` }}
          aria-hidden="true"
        />
      )}
      <header className="app-header">
        <div className="header-top-mobile">
          <button
            type="button"
            className="btn btn-secondary btn-sm mobile-menu-btn"
            onClick={() => setMenuOpen((o) => !o)}
            aria-expanded={menuOpen}
          >
            {menuOpen ? '✕ Cerrar' : '☰ Menú'}
          </button>
          <img src="/logo.png" alt="CustodiApp" className="app-logo mobile-only-logo" />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: '1 1 auto', minWidth: 0, alignItems: 'flex-start', alignSelf: 'stretch', justifyContent: 'space-between' }}>
          <nav className="tabs" style={{ margin: 0, borderBottom: 'none', justifyContent: 'flex-start', gap: '6px', flexWrap: 'wrap', width: '100%' }}>
            <button
              className={`tab-btn ${activeTab === 'calendar' ? 'active' : ''}`}
              onClick={() => setActiveTab('calendar')}
            >
              Calendario de Días
            </button>
            <button
              className={`tab-btn ${activeTab === 'events' ? 'active' : ''}`}
              onClick={() => setActiveTab('events')}
            >
              Eventos
            </button>
            <button
              className={`tab-btn ${activeTab === 'payments' ? 'active' : ''}`}
              onClick={() => setActiveTab('payments')}
            >
              Pagos de Manutención
            </button>
            <button
              type="button"
              className="tab-btn bell-btn"
              onClick={() => setShowRequestsModal(true)}
              title="Ver solicitudes y avisos pendientes"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.73 21a2 2 0 0 1-3.46 0" />
              </svg>
              <span>Solicitudes</span>
              {(() => {
                const todayIso = new Date().toISOString().slice(0, 10);
                const pendingPayCount = (data.payments || []).filter((p) => p.createdBy !== currentUser && (p.status === 'pending' || !p.confirmedByReceiver)).length;
                const activeEvCount = (data.events || []).filter((ev) => ev.date >= todayIso && !dismissedNotices.includes(ev.id)).length;
                const pendingReqCount = (data.changeRequests || []).filter((r) => !r.approvals?.[currentUser]).length;
                const total = (pendingSettings ? 1 : 0) + pendingReqCount + pendingPayCount + activeEvCount;
                return total > 0 ? (
                  <span
                    className="badge-count"
                    style={{ background: '#ef4444', color: '#fff' }}
                  >
                    {total}
                  </span>
                ) : null;
              })()}
            </button>
          </nav>

          <div className={`header-actions ${menuOpen ? 'open' : ''}`} style={{ alignItems: 'center', justifyContent: 'flex-start' }}>
            {isSupabaseConfigured && session ? (
              <>
                {membership && canInvite && (
                  <button className="btn btn-primary btn-sm" onClick={() => { setShowInviteModal(true); setMenuOpen(false); }}>
                    Invitar
                  </button>
                )}
                <button className="btn btn-secondary btn-sm" onClick={() => supabase.auth.signOut()}>
                  Salir
                </button>
              </>
            ) : null}
            <button className="btn btn-secondary btn-sm" onClick={() => { setShowSettingsModal(true); setMenuOpen(false); }} title="Configurar días, nombres, vacaciones y manutención">
              ⚙️ Condiciones
            </button>
          </div>
        </div>

        <div className="header-title desktop-only-logo" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
          <img src="/logo.png" alt="CustodiApp" className="app-logo" />
          {isSupabaseConfigured && session ? (
            membership && (
              <span className="user-label" style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
                <strong>{membership.display_name}</strong>
              </span>
            )
          ) : (
            <span className="user-label" style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>
              Modo local
            </span>
          )}
        </div>
      </header>

      {partnerJoinedNotice && (
        <div className="notice-banner" style={{ margin: '12px auto', maxWidth: '1100px', padding: '12px 16px', background: '#ecfdf5', border: '1px solid #10b981', borderRadius: '8px', color: '#065f46', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <span>{partnerJoinedNotice}</span>
          <button className="btn btn-secondary btn-sm" onClick={() => setPartnerJoinedNotice(null)}>Cerrar</button>
        </div>
      )}

      {activeTab === 'calendar' && (
        <CalendarTab
          days={data.days}
          events={data.events || []}
          payments={data.payments || []}
          onUpdateDay={handleUpdateDay}
          currentUser={currentUser}
          changeRequests={data.changeRequests || []}
          changeHistory={data.changeHistory || []}
          onProposeChange={handleProposeChange}
          onApproveChange={handleApproveChange}
          onRejectChange={handleRejectChange}
          onMarkReturned={handleMarkReturned}
          onGoToTab={setActiveTab}
          onOpenQuickEvent={(dateKey) => setQuickModal({ type: 'event', dateKey })}
          onOpenQuickPayment={(dateKey) => setQuickModal({ type: 'payment', dateKey })}
          settings={settings}
        />
      )}

      {activeTab === 'events' && (
        <EventsTab
          events={data.events || []}
          changeHistory={data.changeHistory || []}
          payments={data.payments || []}
          settings={settings}
          currentUser={currentUser}
          parent1Name={settings.parent1Name}
          parent2Name={settings.parent2Name}
          onAddEvent={(ev) => setData((prev) => ({ ...prev, events: [...(prev.events || []), ev] }))}
          onTogglePaid={(id) =>
            setData((prev) => ({
              ...prev,
              events: (prev.events || []).map((ev) => (ev.id === id ? { ...ev, paid: !ev.paid } : ev))
            }))
          }
          onRespondPermission={(id, status) =>
            setData((prev) => ({
              ...prev,
              events: (prev.events || []).map((ev) => (ev.id === id ? { ...ev, permissionStatus: status } : ev))
            }))
          }
          onDeleteEvent={(id) =>
            setData((prev) => ({
              ...prev,
              events: (prev.events || []).filter((ev) => ev.id !== id)
            }))
          }
        />
      )}

      {activeTab === 'payments' && (
        <PaymentsTab
          payments={data.payments}
          settings={settings}
          currentUser={currentUser}
          onAddPayment={handleAddPayment}
          onToggleStatus={handleTogglePaymentStatus}
          onConfirmPayment={handleConfirmPayment}
          onDeletePayment={handleDeletePayment}
        />
      )}

      {showInviteModal && membership && session?.user && (
        <InviteModal
          familyId={membership.family_id}
          currentUserRole={membership.role}
          userId={session.user.id}
          onClose={() => setShowInviteModal(false)}
        />
      )}

      {showSettingsModal && (
        <SettingsModal
          settings={pendingSettings?.settings || settings}
          currentUser={currentUser}
          onSave={handleProposeSettings}
          onSaveAndInvite={isSupabaseConfigured && membership && canInvite ? () => setShowInviteModal(true) : null}
          onClose={() => setShowSettingsModal(false)}
        />
      )}

      <ProposalDetailModal
        item={detailItem}
        settings={settings}
        currentUser={currentUser}
        onApproveSettings={() => {
          handleApproveSettings();
          setDetailItem(null);
        }}
        onEditSettings={() => {
          setDetailItem(null);
          setShowSettingsModal(true);
        }}
        onCancelSettings={() => {
          setPendingSettings(null);
          syncFamilySettings(undefined, null);
          setDetailItem(null);
        }}
        onApproveChange={handleApproveChange}
        onRejectChange={handleRejectChange}
        onConfirmPayment={handleConfirmPayment}
        onDeletePayment={handleDeletePayment}
        onClose={() => setDetailItem(null)}
      />

      {showRequestsModal && (
        <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && setShowRequestsModal(false)}>
          <div className="modal-content modal-lg">
            <div className="modal-header">
              <h3>🔔 Solicitudes pendientes</h3>
              <button className="btn-close" aria-label="Cerrar" onClick={() => setShowRequestsModal(false)}>&times;</button>
            </div>

            {(() => {
              const pendingPayments = (data.payments || []).filter((p) => p.createdBy !== currentUser && (p.status === 'pending' || !p.confirmedByReceiver));
              if (!pendingSettings && (data.changeRequests || []).length === 0 && pendingPayments.length === 0) {
                return <p className="empty-state">No tienes solicitudes pendientes.</p>;
              }
              return null;
            })()}
            {(pendingSettings || (data.changeRequests || []).length > 0 || (data.payments || []).some((p) => p.createdBy !== currentUser && (p.status === 'pending' || !p.confirmedByReceiver))) && (
              <div className="change-requests-list">
                {(data.payments || [])
                  .filter((p) => p.createdBy !== currentUser && (p.status === 'pending' || !p.confirmedByReceiver))
                  .map((p) => (
                    <div key={`pay-${p.id}`} className="change-request-item">
                      <div className="change-request-info">
                        <strong>💶 Pago: {p.concept} ({Number(p.amount).toFixed(2)} €)</strong>
                        <span className="change-request-meta">
                          Fecha: {p.date?.split('-').reverse().join('/')} · {p.status === 'pending' ? 'Pendiente de pago' : 'Pendiente de confirmar'}
                        </span>
                      </div>
                      <div className="change-request-actions">
                        {p.createdBy !== currentUser && (
                          <button className="btn btn-primary btn-sm" onClick={() => handleConfirmPayment(p.id)}>
                            Confirmar
                          </button>
                        )}
                        <button className="btn btn-danger btn-sm" onClick={() => handleDeletePayment(p.id)}>
                          Eliminar
                        </button>
                      </div>
                    </div>
                  ))}
                {pendingSettings && (() => {
                  const FIELD_LABELS = {
                    parent1Name: 'Progenitor 1',
                    parent2Name: 'Progenitor 2',
                    childName: 'Nombre del menor',
                    monthlySupport: 'Manutención mensual (€)',
                    anchorSaturday: 'Sábado de referencia',
                    anchorOwner: 'Turno fin de semana ref.',
                    weekendPickup: 'Recogida fin de semana',
                    weekendDropoff: 'Entrega fin de semana',
                    evenYearFirst: '1.er turno vacaciones (años pares)',
                    weekdaySchedule: 'Reparto semanal',
                    weekdayHours: 'Horarios semanales',
                    vacations: 'Vacaciones',
                    holidays: 'Festivos'
                  };
                  const diffs = Object.keys(FIELD_LABELS).reduce((acc, key) => {
                    const prevVal = settings?.[key];
                    const nextVal = pendingSettings.settings?.[key];
                    if (JSON.stringify(prevVal) !== JSON.stringify(nextVal)) {
                      const fmt = (v) => (typeof v === 'object' && v !== null ? 'Modificado' : String(v ?? '—'));
                      acc.push({ key, label: FIELD_LABELS[key], from: fmt(prevVal), to: fmt(nextVal) });
                    }
                    return acc;
                  }, []);
                  return (
                  <div className="change-request-item">
                    <div className="change-request-info">
                      <span>
                        <strong>Condiciones:</strong> Propuesto por <strong>{pendingSettings.proposedBy === 'me' ? settings.parent1Name : settings.parent2Name}</strong>
                      </span>
                      {diffs.length > 0 && (
                        <ul style={{ margin: '6px 0', paddingLeft: '18px', fontSize: '0.84rem', color: '#334155' }}>
                          {diffs.map((d) => (
                            <li key={d.key}>
                              <strong>{d.label}:</strong> {d.from} → <strong>{d.to}</strong>
                            </li>
                          ))}
                        </ul>
                      )}
                      <span className="change-request-meta">
                        {settings.parent1Name}: {pendingSettings.approvals?.me ? '✅' : '⏳'} · {settings.parent2Name}: {pendingSettings.approvals?.mom ? '✅' : '⏳'}
                      </span>
                    </div>
                    <div className="change-request-actions">
                      {pendingSettings.proposedBy === currentUser ? (
                        <>
                          <button className="btn btn-secondary btn-sm" onClick={() => { setShowRequestsModal(false); setShowSettingsModal(true); }}>
                            Modificar
                          </button>
                          <button className="btn btn-danger btn-sm" onClick={() => { setPendingSettings(null); syncFamilySettings(undefined, null); }}>
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <>
                          <button className="btn btn-secondary btn-sm" onClick={() => { setShowRequestsModal(false); setDetailItem({ type: 'settings', data: pendingSettings }); }}>
                            Ver
                          </button>
                          {!pendingSettings.approvals?.[currentUser] && (
                            <button className="btn btn-primary btn-sm" onClick={handleApproveSettings}>
                              Validar
                            </button>
                          )}
                          <button className="btn btn-secondary btn-sm" onClick={() => { setShowRequestsModal(false); setShowSettingsModal(true); }}>
                            Contrapropuesta
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  );
                })()}

                {(data.changeRequests || []).map((req) => {
                  const targetLabel = req.targetCustody === 'me' ? settings.parent1Name : req.targetCustody === 'mom' ? settings.parent2Name : req.targetCustody === 'shared' ? 'Compartido' : 'Sin asignar';
                  const proposerLabel = req.proposedBy === 'me' ? settings.parent1Name : settings.parent2Name;
                  const userAlreadyApproved = Boolean(req.approvals?.[currentUser]);
                  const reqDates = (req.dateKey || '').split(',').filter(Boolean);
                  const exDates = req.compensationType === 'swap' && req.exchangeDate ? req.exchangeDate.split(',').filter(Boolean) : [];
                  const MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
                  const fmtList = (arr) => {
                    const groups = [];
                    arr.forEach((k) => {
                      const [, mm, dd] = k.split('-');
                      const mName = MONTHS_ES[Number(mm) - 1] || mm;
                      const dayNum = Number(dd);
                      const last = groups[groups.length - 1];
                      if (last && last.mName === mName) last.days.push(dayNum);
                      else groups.push({ mName, days: [dayNum] });
                    });
                    return groups.map((g) => `${g.days.join(', ')} de ${g.mName}`).join(', ');
                  };

                  const renderMiniCal = (title, highlightDates, color) => {
                    const refKey = highlightDates[0] || reqDates[0];
                    if (!refKey) return null;
                    const [ry, rm] = refKey.split('-');
                    const yearNum = Number(ry);
                    const monthNum = Number(rm) - 1;
                    const daysInMonth = new Date(yearNum, monthNum + 1, 0).getDate();
                    const firstDay = (new Date(yearNum, monthNum, 1).getDay() + 6) % 7;
                    const cells = Array.from({ length: firstDay }, () => null).concat(
                      Array.from({ length: daysInMonth }, (_, i) => i + 1)
                    );
                    return (
                      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '6px' }}>
                        <div style={{ fontSize: '0.7rem', fontWeight: 600, color: '#475569', marginBottom: '4px', display: 'flex', justifyContent: 'space-between' }}>
                          <span>{title}</span>
                          <span>{`${rm}/${ry}`}</span>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '2px', textAlign: 'center', fontSize: '0.66rem' }}>
                          {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((wd) => (
                            <span key={wd} style={{ color: '#94a3b8', fontWeight: 600 }}>{wd}</span>
                          ))}
                          {cells.map((dayNum, idx) => {
                            if (!dayNum) return <span key={`e-${idx}`} />;
                            const cellKey = `${ry}-${rm}-${String(dayNum).padStart(2, '0')}`;
                            const active = highlightDates.includes(cellKey);
                            return (
                              <span
                                key={cellKey}
                                style={{
                                  padding: '2px 0',
                                  borderRadius: '4px',
                                  fontWeight: active ? 700 : 400,
                                  background: active ? color : 'transparent',
                                  color: active ? '#fff' : '#334155'
                                }}
                              >
                                {dayNum}
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    );
                  };

                  return (
                    <div key={req.id} className="change-request-item">
                      <div className="change-request-info">
                        <span>
                          {req.proposedBy === currentUser ? (
                            <><strong>Has propuesto</strong> pasar <strong>{fmtList(reqDates)}</strong> a <strong>{targetLabel}</strong></>
                          ) : (
                            <><strong>{proposerLabel}</strong> propone pasar <strong>{fmtList(reqDates)}</strong> a <strong>{targetLabel}</strong></>
                          )}
                          {exDates.length > 0
                            ? ` (a cambio de ${fmtList(exDates)})`
                            : ' (queda a devolver)'}
                        </span>
                        <span className="change-request-meta">
                          {(() => {
                            const pending = [];
                            if (!req.approvals?.me) pending.push(settings.parent1Name);
                            if (!req.approvals?.mom) pending.push(settings.parent2Name);
                            return pending.length > 0
                              ? `Pendiente de ${pending.join(' y ')} ⏳`
                              : 'Aceptado por ambos ✅';
                          })()}
                          {req.reason ? ` · Motivo: ${req.reason}` : ''}
                        </span>
                        <div style={{ display: 'grid', gridTemplateColumns: exDates.length > 0 ? '1fr 1fr' : '1fr', gap: '8px', marginTop: '8px', maxWidth: exDates.length > 0 ? '420px' : '210px' }}>
                          {renderMiniCal('Originales', reqDates, '#2563eb')}
                          {exDates.length > 0 && renderMiniCal('Nuevos (cambio)', exDates, '#10b981')}
                        </div>
                      </div>
                      <div className="change-request-actions">
                        {!userAlreadyApproved && (
                          <button className="btn btn-primary btn-sm" onClick={() => handleApproveChange(req.id)}>
                            Validar
                          </button>
                        )}
                        <button className="btn btn-danger btn-sm" onClick={() => handleRejectChange(req.id)}>
                          {req.proposedBy === currentUser ? 'Cancelar' : 'Rechazar'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {(() => {
              const pendingPayments = (data.payments || []).filter((p) => p.status === 'pending' || !p.confirmedByReceiver);
              const todayIso = new Date().toISOString().slice(0, 10);
              const upcomingEvents = (data.events || [])
                .filter((ev) => ev.date >= todayIso && !dismissedNotices.includes(ev.id))
                .sort((a, b) => a.date.localeCompare(b.date))
                .slice(0, 5);

              return (
                <>
                  {pendingPayments.length > 0 && (
                    <div style={{ marginTop: '14px' }}>
                      <h4 className="settings-section-title">Pagos pendientes ({pendingPayments.length})</h4>
                      <div className="change-requests-list" style={{ marginTop: '8px' }}>
                        {pendingPayments.map((p) => (
                          <div key={p.id} className="change-request-item">
                            <div className="change-request-info">
                              <strong>{p.concept}</strong> ({Number(p.amount).toFixed(2)} €)
                              <span className="change-request-meta">
                                Fecha: {p.date.split('-').reverse().join('/')} · {p.status === 'pending' ? 'Pago pendiente' : 'Pendiente de confirmar visto'}
                              </span>
                            </div>
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => { setShowRequestsModal(false); setActiveTab('payments'); }}
                            >
                              Ir a Pagos
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {upcomingEvents.length > 0 && (
                    <div style={{ marginTop: '14px' }}>
                      <h4 className="settings-section-title">Avisos de cumpleaños y eventos ({upcomingEvents.length})</h4>
                      <div className="change-requests-list" style={{ marginTop: '8px' }}>
                        {upcomingEvents.map((ev) => (
                          <div key={ev.id} className="change-request-item" style={{ background: '#f8fafc', borderColor: 'var(--border)' }}>
                            <div className="change-request-info">
                              <strong>{ev.title}</strong>
                              <span className="change-request-meta">
                                Fecha: {ev.date.split('-').reverse().join('/')}
                                {ev.amount > 0 ? ` · ${Number(ev.amount).toFixed(2)} € (${ev.paid ? 'Pagado' : 'Pendiente'})` : ''}
                              </span>
                            </div>
                            <div className="change-request-actions">
                              <button
                                className="btn btn-primary btn-sm"
                                onClick={() => setDismissedNotices((prev) => [...prev, ev.id])}
                              >
                                ✓ Marcar leído
                              </button>
                              <button
                                className="btn btn-secondary btn-sm"
                                onClick={() => { setShowRequestsModal(false); setActiveTab('events'); }}
                              >
                                Ver
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      )}

      {quickModal && (
        <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && setQuickModal(null)}>
          <div className="modal-content">
            <div className="modal-header">
              <h3>{quickModal.type === 'event' ? '🎉 Nuevo evento / actividad' : '💶 Nuevo pago'}</h3>
              <button className="btn-close" aria-label="Cerrar" onClick={() => setQuickModal(null)}>&times;</button>
            </div>
            <p className="modal-date">Fecha: {quickModal.dateKey.split('-').reverse().join('/')}</p>
            {quickModal.type === 'event' ? (
              <form
                className="auth-form"
                style={{ marginTop: 0 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  const fd = new FormData(e.target);
                  const title = String(fd.get('title') || '').trim();
                  if (!title) return;
                  const amount = parseFloat(fd.get('amount')) || 0;
                  setData((prev) => ({
                    ...prev,
                    events: [
                      ...(prev.events || []),
                      {
                        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
                        date: quickModal.dateKey,
                        title,
                        payer: String(fd.get('payer') || 'both'),
                        amount,
                        paid: amount === 0,
                        reminder: String(fd.get('reminder') || '1_day_before'),
                        createdBy: currentUser,
                        permissionStatus: 'approved',
                        note: String(fd.get('note') || '').trim(),
                        photo: quickEventPhoto || ''
                      }
                    ]
                  }));
                  setQuickEventPhoto('');
                  setQuickModal(null);
                }}
              >
                <div className="form-group">
                  <label>Evento / Actividad</label>
                  <input name="title" type="text" placeholder="Ej. Cumpleaños, excursión..." required autoFocus />
                </div>
                <div className="form-group">
                  <label>¿Quién paga?</label>
                  <select name="payer" defaultValue="both">
                    <option value="both">Ambos (50/50)</option>
                    <option value="me">{settings.parent1Name}</option>
                    <option value="mom">{settings.parent2Name}</option>
                    <option value="none">Sin coste</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Importe (€, opcional)</label>
                  <input name="amount" type="number" step="0.01" min="0" placeholder="0.00" />
                </div>
                <div className="form-group">
                  <label>Nota (opcional)</label>
                  <input name="note" type="text" placeholder="Lugar, hora..." />
                </div>
                <div className="form-group">
                  <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', alignSelf: 'flex-start' }}>
                    📷 {quickEventPhoto ? 'Cambiar imagen' : 'Adjuntar imagen (opcional)'}
                    <input
                      type="file"
                      accept="image/*"
                      hidden
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => setQuickEventPhoto(String(reader.result || ''));
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                  {quickEventPhoto && (
                    <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <img src={quickEventPhoto} alt="Adjunto" style={{ width: '54px', height: '54px', objectFit: 'cover', borderRadius: '6px' }} />
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => setQuickEventPhoto('')}>Quitar</button>
                    </div>
                  )}
                </div>
                <div className="modal-footer" style={{ marginTop: '8px' }}>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setQuickModal(null)}>Cancelar</button>
                  <button type="submit" className="btn btn-primary btn-sm">Guardar evento</button>
                </div>
              </form>
            ) : (
              <QuickPaymentForm
                dateKey={quickModal.dateKey}
                settings={settings}
                onSave={(payment) => {
                  handleAddPayment(payment);
                  setQuickModal(null);
                }}
                onCancel={() => setQuickModal(null)}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function QuickPaymentForm({ dateKey, settings, onSave, onCancel }) {
  const monthNum = Number(dateKey?.split('-')[1]) || (new Date().getMonth() + 1);
  const fixedSupport = settings?.hasSupport !== false ? Number(settings?.monthlySupport || 0) : 0;
  const activeAddons = (settings?.temporaryAddons || []).filter((a) => {
    if (!a.active || !(a.amount > 0)) return false;
    return !a.months || a.months.length === 0 || a.months.includes(monthNum);
  });

  const stipulatedItems = [];
  if (fixedSupport > 0) {
    stipulatedItems.push({ id: 'fixed-support', label: 'Manutención mensual', amount: fixedSupport });
  }
  activeAddons.forEach((a) => {
    stipulatedItems.push({ id: a.id, label: a.name || 'Añadido', amount: Number(a.amount || 0) });
  });

  const [selectedIds, setSelectedIds] = useState([]);
  const [concept, setConcept] = useState('Pago puntual');
  const [amount, setAmount] = useState('');
  const [status, setStatus] = useState('paid');
  const [note, setNote] = useState('');
  const [photo, setPhoto] = useState('');

  const toggleItem = (id) => {
    const nextIds = selectedIds.includes(id)
      ? selectedIds.filter((x) => x !== id)
      : [...selectedIds, id];
    setSelectedIds(nextIds);
    const chosen = stipulatedItems.filter((it) => nextIds.includes(it.id));
    if (chosen.length > 0) {
      const total = chosen.reduce((sum, it) => sum + it.amount, 0);
      setAmount(String(total));
      if (chosen.length === stipulatedItems.length && stipulatedItems.length > 1) {
        setConcept('Cuota mensual completa');
      } else {
        setConcept(chosen.map((it) => it.label).join(' + '));
      }
    } else {
      setConcept('Pago puntual');
      setAmount('');
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const num = parseFloat(amount);
    if (isNaN(num) || num < 0) return;
    onSave({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      date: dateKey,
      amount: num,
      concept: concept.trim() || 'Pago puntual',
      childId: 'all',
      status,
      note: note.trim(),
      photo
    });
  };

  return (
    <form className="auth-form" style={{ marginTop: 0 }} onSubmit={handleSubmit}>
      {stipulatedItems.length > 0 && (
        <div className="form-group">
          <label>Pagos fijos de este mes (marca uno o varios)</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
            {stipulatedItems.map((item) => {
              const checked = selectedIds.includes(item.id);
              return (
                <label
                  key={item.id}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '5px 10px',
                    borderRadius: '999px',
                    border: checked ? '1.5px solid var(--primary, #2563eb)' : '1px solid var(--border, #d1d5db)',
                    background: checked ? 'rgba(37, 99, 235, 0.1)' : 'var(--bg-card, #fff)',
                    cursor: 'pointer',
                    fontSize: '0.84rem',
                    fontWeight: checked ? 600 : 400
                  }}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleItem(item.id)}
                  />
                  <span>{item.label} ({item.amount.toFixed(2)} €)</span>
                </label>
              );
            })}
          </div>
        </div>
      )}
      <div className="form-group">
        <label>Concepto</label>
        <input
          type="text"
          value={concept}
          onChange={(e) => setConcept(e.target.value)}
          required
          autoFocus
        />
      </div>
      <div className="form-group">
        <label>Importe (€) — puedes ajustar una fracción para descontar</label>
        <input
          type="number"
          step="0.01"
          min="0"
          placeholder="0.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          required
        />
      </div>
      <div className="form-group">
        <label>Estado</label>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="paid">Pagado</option>
          <option value="pending">Pendiente</option>
        </select>
      </div>
      <div className="form-group">
        <label>Nota (opcional)</label>
        <input
          type="text"
          placeholder="Transferencia, Bizum..."
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      </div>
      <div className="form-group">
        <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer', alignSelf: 'flex-start' }}>
          📷 {photo ? 'Cambiar justificante / imagen' : 'Adjuntar imagen (opcional)'}
          <input
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => setPhoto(String(reader.result || ''));
              reader.readAsDataURL(file);
            }}
          />
        </label>
        {photo && (
          <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <img src={photo} alt="Adjunto" style={{ width: '54px', height: '54px', objectFit: 'cover', borderRadius: '6px' }} />
            <button type="button" className="btn btn-danger btn-sm" onClick={() => setPhoto('')}>Quitar</button>
          </div>
        )}
      </div>
      <div className="modal-footer" style={{ marginTop: '8px' }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onCancel}>Cancelar</button>
        <button type="submit" className="btn btn-primary btn-sm">Guardar pago</button>
      </div>
    </form>
  );
}

