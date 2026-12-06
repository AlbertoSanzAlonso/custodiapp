import { useState, useMemo } from 'react';
import { sendAppEmail } from '../lib/email.js';

function formatCurrency(num) {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR'
  }).format(num);
}

export default function PaymentsTab({ payments, settings, currentUser = 'me', onAddPayment, onToggleStatus, onConfirmPayment, onDeletePayment }) {
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const childrenList = settings?.children || [{ id: 'child-1', name: 'Hijo/a 1' }];
  const [date, setDate] = useState(todayStr);
  const selectedMonth = Number(date?.split('-')[1]) || (today.getMonth() + 1);
  const fixedSupport = settings?.hasSupport !== false ? Number(settings?.monthlySupport || 0) : 0;
  const activeAddons = (settings?.temporaryAddons || []).filter((a) => {
    if (!a.active || !(a.amount > 0)) return false;
    return !a.months || a.months.length === 0 || a.months.includes(selectedMonth);
  });
  const addonsTotal = activeAddons.reduce((sum, a) => sum + Number(a.amount || 0), 0);
  const expectedMonthly = fixedSupport + addonsTotal;

  const stipulatedItems = useMemo(() => {
    const items = [];
    if (fixedSupport > 0) {
      items.push({ id: 'fixed-support', label: 'Manutención mensual', amount: fixedSupport });
    }
    activeAddons.forEach((a) => {
      items.push({ id: a.id, label: a.name || 'Añadido', amount: Number(a.amount || 0) });
    });
    return items;
  }, [fixedSupport, activeAddons]);

  const [selectedStipulatedIds, setSelectedStipulatedIds] = useState([]);
  const [amount, setAmount] = useState(expectedMonthly > 0 ? String(expectedMonthly) : '');
  const [concept, setConcept] = useState('Manutención mensual');
  const [customConcept, setCustomConcept] = useState('');
  const [childId, setChildId] = useState('all');
  const [status, setStatus] = useState('paid');
  const [notifyVia, setNotifyVia] = useState('whatsapp'); // 'whatsapp' | 'email' | 'both' | 'none'
  const [note, setNote] = useState('');

  const [yearFilter, setYearFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [childFilter, setChildFilter] = useState('all');
  const [isFormOpen, setIsFormOpen] = useState(false);

  const years = useMemo(() => {
    const set = new Set(payments.map((p) => p.date.slice(0, 4)));
    set.add(String(today.getFullYear()));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [payments, today]);

  const filteredPayments = useMemo(() => {
    return [...payments]
      .sort((a, b) => b.date.localeCompare(a.date))
      .filter((p) => {
        if (yearFilter !== 'all' && !p.date.startsWith(yearFilter)) return false;
        if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        if (childFilter !== 'all' && (p.childId || 'all') !== childFilter) return false;
        return true;
      });
  }, [payments, yearFilter, statusFilter, childFilter]);

  const activeYear = yearFilter === 'all' ? String(today.getFullYear()) : yearFilter;

  const currentMonthKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
  const currentMonthNum = today.getMonth() + 1;
  const currentMonthAddons = (settings?.temporaryAddons || []).filter((a) => {
    if (!a.active || !(a.amount > 0)) return false;
    return !a.months || a.months.length === 0 || a.months.includes(currentMonthNum);
  });
  const expectedCurrentMonth = fixedSupport + currentMonthAddons.reduce((s, a) => s + Number(a.amount || 0), 0);

  const stats = useMemo(() => {
    let yearTotal = 0, yearCount = 0, pendingTotal = 0, pendingCount = 0, currentMonthPaid = 0;
    payments.forEach((p) => {
      if (p.date.startsWith(activeYear) && p.status === 'paid') {
        yearTotal += p.amount;
        yearCount++;
      }
      if (p.date.startsWith(currentMonthKey)) {
        if (p.status === 'paid') {
          currentMonthPaid += p.amount;
        } else if (p.status === 'pending') {
          pendingTotal += p.amount;
          pendingCount++;
        }
      }
    });
    const stipulatedRemaining = Math.max(0, expectedCurrentMonth - currentMonthPaid - pendingTotal);
    const monthPendingTotal = pendingTotal + stipulatedRemaining;
    const paidSorted = payments
      .filter((p) => p.status === 'paid')
      .sort((a, b) => b.date.localeCompare(a.date));
    return {
      yearTotal,
      yearCount,
      pendingTotal: monthPendingTotal,
      pendingCount,
      stipulatedRemaining,
      lastPaid: paidSorted[0] || null
    };
  }, [payments, activeYear, currentMonthKey, expectedCurrentMonth]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const num = parseFloat(amount);
    if (!date || isNaN(num) || num < 0) return;

    const finalConcept = concept === 'Pago puntual'
      ? (customConcept.trim() || 'Pago puntual')
      : concept;

    onAddPayment({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      date,
      amount: num,
      concept: finalConcept,
      childId,
      status,
      note: note.trim()
    });

    const msg = `👋 ¡Hola! He registrado un pago en *CustodiApp*:\n💶 *${formatCurrency(num)}* (${finalConcept})\n📅 Fecha: ${date.split('-').reverse().join('/')}\n\nEntra en la app para confirmar que lo has visto:\n${window.location.origin}`;
    if (notifyVia === 'whatsapp' || notifyVia === 'both') {
      const savedPhone = localStorage.getItem('noapp_partner_phone') || '';
      window.open(`https://wa.me/${savedPhone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    }
    if (notifyVia === 'email' || notifyVia === 'both') {
      let partnerEmail = localStorage.getItem('noapp_partner_email') || '';
      if (!partnerEmail) {
        partnerEmail = window.prompt('Email del otro progenitor para enviar el aviso (se guardará):') || '';
        if (partnerEmail.trim()) localStorage.setItem('noapp_partner_email', partnerEmail.trim());
      }
      if (partnerEmail.trim()) {
        sendAppEmail({
          to: partnerEmail.trim(),
          subject: `CustodiApp: Pago de ${finalConcept}`,
          text: msg
        }).then((ok) => {
          if (!ok) {
            window.location.href = `mailto:${encodeURIComponent(partnerEmail.trim())}?subject=${encodeURIComponent(`CustodiApp: Pago de ${finalConcept}`)}&body=${encodeURIComponent(msg)}`;
          }
        });
      }
    }

    setAmount('');
    setCustomConcept('');
    setNote('');
  };

  const handleExportCsv = () => {
    if (payments.length === 0) {
      alert('No hay pagos para exportar.');
      return;
    }
    const headers = ['Fecha', 'Concepto', 'Importe', 'Estado', 'Nota'];
    const rows = [...payments]
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((p) => [
        p.date,
        `"${(p.concept || '').replace(/"/g, '""')}"`,
        p.amount.toFixed(2),
        p.status === 'paid' ? 'Pagado' : 'Pendiente',
        `"${(p.note || '').replace(/"/g, '""')}"`
      ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pagos-manutencion.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main>
      <section className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Cuota Mensual Prevista</span>
          <span className="stat-value">{expectedMonthly > 0 ? formatCurrency(expectedMonthly) : 'Sin fija'}</span>
          <span className="stat-sub">
            {activeAddons.length > 0
              ? `Fijo ${formatCurrency(fixedSupport)} + ${activeAddons.map((a) => a.name || 'Añadido').join(', ')}`
              : settings?.hasSupport === false
                ? 'Sin manutención fija'
                : 'Solo cuantía fija'}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Total Pagado ({activeYear})</span>
          <span className="stat-value">{formatCurrency(stats.yearTotal)}</span>
          <span className="stat-sub">
            {stats.yearCount} pago{stats.yearCount === 1 ? '' : 's'}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Pendiente este mes</span>
          <span className="stat-value text-warning">{formatCurrency(stats.pendingTotal)}</span>
          <span className="stat-sub">
            {stats.pendingTotal <= 0
              ? '¡Al día este mes!'
              : stats.stipulatedRemaining > 0
                ? `Falta ${formatCurrency(stats.stipulatedRemaining)} de cuota`
                : `${stats.pendingCount} pendiente${stats.pendingCount === 1 ? '' : 's'} este mes`}
          </span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Último Pago</span>
          <span className="stat-value">
            {stats.lastPaid ? formatCurrency(stats.lastPaid.amount) : '—'}
          </span>
          <span className="stat-sub">
            {stats.lastPaid
              ? `${stats.lastPaid.date.split('-').reverse().join('/')} · ${stats.lastPaid.concept}`
              : 'Sin registros'}
          </span>
        </div>
      </section>

      <section className="payment-form-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: isFormOpen ? '12px' : 0 }}>
          <h3 style={{ margin: 0 }}>Registrar Pago</h3>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setIsFormOpen((v) => !v)}
          >
            {isFormOpen ? 'Ocultar' : '+ Nuevo pago'}
          </button>
        </div>
        {isFormOpen && (
        <form className="payment-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="pay-date">Fecha</label>
            <input id="pay-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="form-group">
            <label htmlFor="pay-amount">Importe (€)</label>
            <input
              id="pay-amount"
              type="number"
              step="0.01"
              min="0"
              placeholder="250.00"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="pay-concept">Concepto / Pago fijo</label>
            <select
              id="pay-concept"
              value={concept}
              onChange={(e) => {
                const val = e.target.value;
                setConcept(val);
                setSelectedStipulatedIds([]);
                if (val === 'Manutención mensual' && fixedSupport > 0) {
                  setAmount(String(fixedSupport));
                } else if (val === 'Cuota mensual completa' && expectedMonthly > 0) {
                  setAmount(String(expectedMonthly));
                } else {
                  const matchedAddon = activeAddons.find((a) => (a.name || 'Añadido') === val);
                  if (matchedAddon) setAmount(String(matchedAddon.amount));
                }
              }}
            >
              {expectedMonthly > 0 && (
                <option value="Cuota mensual completa">
                  Cuota completa ({formatCurrency(expectedMonthly)})
                </option>
              )}
              {fixedSupport > 0 && (
                <option value="Manutención mensual">
                  Manutención mensual ({formatCurrency(fixedSupport)})
                </option>
              )}
              {activeAddons.map((a) => {
                const label = a.name || 'Añadido';
                return (
                  <option key={a.id} value={label}>
                    {label} ({formatCurrency(a.amount)})
                  </option>
                );
              })}
              <option value="Pago puntual">Pago puntual (concepto libre)</option>
              <option value="Gastos extraordinarios">Gastos extraordinarios</option>
              <option value="Colegio / Actividades">Colegio / Actividades</option>
              <option value="Salud / Ropa">Salud / Ropa</option>
              <option value="Otro">Otro</option>
            </select>
          </div>
          {stipulatedItems.length > 0 && (
            <div className="form-group" style={{ gridColumn: '1 / -1' }}>
              <label>Pagos estipulados para este mes (puedes marcar uno o varios)</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '4px' }}>
                {stipulatedItems.map((item) => {
                  const checked = selectedStipulatedIds.includes(item.id);
                  return (
                    <label
                      key={item.id}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 12px',
                        borderRadius: '999px',
                        border: checked ? '1.5px solid var(--primary, #2563eb)' : '1px solid var(--border, #d1d5db)',
                        background: checked ? 'rgba(37, 99, 235, 0.1)' : 'var(--bg-card, #fff)',
                        cursor: 'pointer',
                        fontSize: '0.88rem',
                        fontWeight: checked ? 600 : 400
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          const nextIds = checked
                            ? selectedStipulatedIds.filter((id) => id !== item.id)
                            : [...selectedStipulatedIds, item.id];
                          setSelectedStipulatedIds(nextIds);
                          const chosen = stipulatedItems.filter((it) => nextIds.includes(it.id));
                          if (chosen.length > 0) {
                            const total = chosen.reduce((s, it) => s + it.amount, 0);
                            setAmount(String(total));
                            if (chosen.length === stipulatedItems.length && stipulatedItems.length > 1) {
                              setConcept('Cuota mensual completa');
                            } else if (chosen.length === 1) {
                              setConcept(chosen[0].label);
                            } else {
                              setConcept('Pago puntual');
                              setCustomConcept(chosen.map((it) => it.label).join(' + '));
                            }
                          }
                        }}
                      />
                      <span>{item.label} ({formatCurrency(item.amount)})</span>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
          {concept === 'Pago puntual' && (
            <div className="form-group">
              <label htmlFor="pay-custom-concept">Concepto puntual</label>
              <input
                id="pay-custom-concept"
                type="text"
                placeholder="Ej. Excursión, material..."
                value={customConcept}
                onChange={(e) => setCustomConcept(e.target.value)}
                required
              />
            </div>
          )}
          <div className="form-group">
            <label htmlFor="pay-child">Hijo / Hija</label>
            <select id="pay-child" value={childId} onChange={(e) => setChildId(e.target.value)}>
              <option value="all">Todos / General</option>
              {childrenList.map((c) => (
                <option key={c.id} value={c.id}>{c.name || 'Hijo/a'}</option>
              ))}
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="pay-status">Estado</label>
            <select id="pay-status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="paid">Pagado</option>
              <option value="pending">Pendiente</option>
            </select>
          </div>
          <div className="form-group">
            <label htmlFor="pay-notify">Avisar por</label>
            <select id="pay-notify" value={notifyVia} onChange={(e) => setNotifyVia(e.target.value)}>
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Correo electrónico</option>
              <option value="both">Ambos (WhatsApp + Correo)</option>
              <option value="none">No avisar</option>
            </select>
          </div>
          <div className="form-group form-group-wide">
            <label htmlFor="pay-note">Nota / Método (opcional)</label>
            <input
              id="pay-note"
              type="text"
              placeholder="Ej. Transferencia, Bizum, Mes de diciembre..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary">Guardar Pago</button>
          </div>
        </form>
        )}
      </section>

      <section className="payments-list-card">
        <div className="list-header">
          <h3>Historial de Pagos</h3>
          <div className="list-filters">
            <select value={childFilter} onChange={(e) => setChildFilter(e.target.value)}>
              <option value="all">Todos los hijos</option>
              {childrenList.map((c) => (
                <option key={c.id} value={c.id}>{c.name || 'Hijo/a'}</option>
              ))}
            </select>
            <select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)}>
              <option value="all">Todos los años</option>
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="all">Todos los estados</option>
              <option value="paid">Pagados</option>
              <option value="pending">Pendientes</option>
            </select>
            <button className="btn btn-secondary btn-sm" onClick={handleExportCsv}>
              Exportar CSV
            </button>
          </div>
        </div>

        <div className="table-responsive">
          <table className="payments-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Hijo/a</th>
                <th>Concepto</th>
                <th>Nota</th>
                <th>Importe</th>
                <th>Estado</th>
                <th>Confirmación</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredPayments.map((p) => {
                const childName = p.childId && p.childId !== 'all'
                  ? (childrenList.find((c) => c.id === p.childId)?.name || 'Hijo/a')
                  : 'General';
                const canConfirm = !p.confirmedByReceiver && (!p.createdBy || p.createdBy !== currentUser);
                return (
                <tr key={p.id}>
                  <td>{p.date.split('-').reverse().join('/')}</td>
                  <td>{childName}</td>
                  <td>{p.concept}</td>
                  <td>{p.note || '—'}</td>
                  <td style={{ fontWeight: 600 }}>{formatCurrency(p.amount)}</td>
                  <td>
                    <span
                      className={`status-pill ${p.status === 'paid' ? 'status-paid' : 'status-pending'}`}
                      title="Haz clic para cambiar estado"
                      onClick={() => onToggleStatus(p.id)}
                    >
                      {p.status === 'paid' ? 'Pagado' : 'Pendiente'}
                    </span>
                  </td>
                  <td>
                    {p.confirmedByReceiver ? (
                      <span className="status-pill status-paid">Confirmado ✅</span>
                    ) : canConfirm && onConfirmPayment ? (
                      <button className="btn btn-primary btn-sm" onClick={() => onConfirmPayment(p.id)}>
                        Confirmar visto
                      </button>
                    ) : (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                        <select
                          defaultValue="email"
                          id={`notify-method-${p.id}`}
                          style={{ fontSize: '0.75rem', padding: '3px 4px' }}
                        >
                          <option value="email">Correo</option>
                          <option value="whatsapp">WhatsApp</option>
                          <option value="both">Ambos</option>
                        </select>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => {
                            const method = document.getElementById(`notify-method-${p.id}`)?.value || 'email';
                            const msg = `👋 ¡Hola! Te recuerdo un pago pendiente de confirmar en *CustodiApp*:\n💶 *${formatCurrency(p.amount)}* (${p.concept})\n📅 Fecha: ${p.date.split('-').reverse().join('/')}\n\nEntra en la app para confirmar que lo has visto:\n${window.location.origin}`;
                            if (method === 'whatsapp' || method === 'both') {
                              const savedPhone = localStorage.getItem('noapp_partner_phone') || '';
                              window.open(`https://wa.me/${savedPhone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
                            }
                            if (method === 'email' || method === 'both') {
                              let partnerEmail = localStorage.getItem('noapp_partner_email') || '';
                              if (!partnerEmail) {
                                partnerEmail = window.prompt('Email del otro progenitor para enviar el aviso (se guardará):') || '';
                                if (partnerEmail.trim()) localStorage.setItem('noapp_partner_email', partnerEmail.trim());
                              }
                              if (partnerEmail.trim()) {
                                sendAppEmail({
                                  to: partnerEmail.trim(),
                                  subject: `CustodiApp: Pago de ${p.concept}`,
                                  text: msg
                                }).then((ok) => {
                                  if (!ok) {
                                    window.location.href = `mailto:${encodeURIComponent(partnerEmail.trim())}?subject=${encodeURIComponent(`CustodiApp: Pago de ${p.concept}`)}&body=${encodeURIComponent(msg)}`;
                                  } else {
                                    alert(`Aviso enviado por correo a ${partnerEmail.trim()}`);
                                  }
                                });
                              }
                            }
                          }}
                        >
                          Avisar
                        </button>
                      </div>
                    )}
                  </td>
                  <td>
                    <button className="btn btn-danger btn-sm" onClick={() => onDeletePayment(p.id)}>
                      Eliminar
                    </button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
          {filteredPayments.length === 0 && (
            <p className="empty-state">No hay pagos registrados todavía.</p>
          )}
        </div>
      </section>
    </main>
  );
}
