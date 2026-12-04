import { useState, useMemo } from 'react';
import { getAlternatingWeekendCustody } from './CalendarTab.jsx';

function formatCurrency(num) {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR'
  }).format(num);
}

export default function EventsTab({
  events,
  changeHistory = [],
  payments = [],
  settings,
  currentUser = 'me',
  parent1Name = 'Progenitor 1',
  parent2Name = 'Progenitor 2',
  onAddEvent,
  onTogglePaid,
  onRespondPermission,
  onDeleteEvent
}) {
  const today = new Date();
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const [date, setDate] = useState(todayStr);
  const [title, setTitle] = useState('');
  const [payer, setPayer] = useState('both'); // 'both' | 'me' | 'mom' | 'none'
  const [amount, setAmount] = useState('');
  const [paid, setPaid] = useState(false);
  const [note, setNote] = useState('');
  const [reminder, setReminder] = useState('1_day_before');
  const [addToCalendar, setAddToCalendar] = useState(true);
  const [filterPaid, setFilterPaid] = useState('all');
  const [isFormOpen, setIsFormOpen] = useState(false);

  const REMINDER_LABELS = {
    '1_day_before': 'El día antes',
    'same_day': 'El mismo día',
    '2_days_before': '2 días antes',
    '1_week_before': '1 semana antes',
    'none': 'Sin aviso'
  };

  const PAYER_LABELS = {
    both: 'Ambos (50/50)',
    me: parent1Name,
    mom: parent2Name,
    none: 'Sin coste'
  };

  const filteredEvents = useMemo(() => {
    return [...events]
      .sort((a, b) => a.date.localeCompare(b.date))
      .filter((ev) => {
        if (filterPaid === 'paid') return ev.paid;
        if (filterPaid === 'pending') return !ev.paid && ev.amount > 0;
        return true;
      });
  }, [events, filterPaid]);

  const pendingTotal = useMemo(() => {
    return events
      .filter((ev) => !ev.paid && ev.amount > 0)
      .reduce((acc, ev) => acc + ev.amount, 0);
  }, [events]);

  const getGoogleCalendarUrl = (evDate, evTitle, evNote) => {
    const cleanDate = evDate.replace(/-/g, '');
    const details = evNote ? `${evNote} (CustodiApp)` : 'Evento agendado en CustodiApp';
    return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(evTitle)}&dates=${cleanDate}/${cleanDate}&details=${encodeURIComponent(details)}`;
  };

  const downloadIcsEvent = (evDate, evTitle, evNote) => {
    const cleanDate = evDate.replace(/-/g, '');
    const desc = (evNote ? `${evNote} (CustodiApp)` : 'Evento agendado en CustodiApp').replace(/\n/g, '\\n');
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//CustodiApp//ES',
      'BEGIN:VEVENT',
      `DTSTART;VALUE=DATE:${cleanDate}`,
      `DTEND;VALUE=DATE:${cleanDate}`,
      `SUMMARY:${evTitle}`,
      `DESCRIPTION:${desc}`,
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${evTitle.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!date || !title.trim()) return;
    const numAmount = payer === 'none' ? 0 : parseFloat(amount) || 0;

    const [ey, em, ed] = date.split('-').map(Number);
    const dayOwner = getAlternatingWeekendCustody(ey, em - 1, ed, settings);
    const needsPermission = Boolean(dayOwner && dayOwner !== 'shared' && dayOwner !== currentUser);

    onAddEvent({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      date,
      title: title.trim(),
      payer,
      amount: numAmount,
      paid: numAmount === 0 ? true : paid,
      reminder,
      createdBy: currentUser,
      permissionStatus: needsPermission ? 'pending' : 'approved',
      note: note.trim()
    });

    if (addToCalendar) {
      window.open(getGoogleCalendarUrl(date, title.trim(), note.trim()), '_blank', 'noopener,noreferrer');
    }

    setTitle('');
    setAmount('');
    setNote('');
    setPaid(false);
  };

  return (
    <main>
      <section className="stats-grid">
        <div className="stat-card">
          <span className="stat-label">Eventos Agendados</span>
          <span className="stat-value">{events.length}</span>
          <span className="stat-sub">Cumpleaños, excursiones, citas...</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Pendiente de Pago</span>
          <span className="stat-value text-warning">{formatCurrency(pendingTotal)}</span>
          <span className="stat-sub">En eventos con coste</span>
        </div>
      </section>

      <section className="payment-form-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: isFormOpen ? '12px' : 0 }}>
          <h3 style={{ margin: 0 }}>Agendar Evento</h3>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setIsFormOpen((v) => !v)}
          >
            {isFormOpen ? 'Ocultar' : '+ Nuevo evento'}
          </button>
        </div>
        {isFormOpen && (
        <form className="payment-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="ev-date">Fecha</label>
            <input id="ev-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </div>
          <div className="form-group form-group-wide">
            <label htmlFor="ev-title">Evento</label>
            <input
              id="ev-title"
              type="text"
              placeholder="Ej. Cumpleaños de Leo, Excursión..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="form-group">
            <label htmlFor="ev-payer">¿Quién pone el dinero?</label>
            <select id="ev-payer" value={payer} onChange={(e) => setPayer(e.target.value)}>
              <option value="both">Ambos (50/50)</option>
              <option value="me">{parent1Name}</option>
              <option value="mom">{parent2Name}</option>
              <option value="none">Sin coste</option>
            </select>
          </div>
          {payer !== 'none' && (
            <>
              <div className="form-group">
                <label htmlFor="ev-amount">Importe (€)</label>
                <input
                  id="ev-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="form-group">
                <label htmlFor="ev-paid">Estado</label>
                <select id="ev-paid" value={paid ? 'paid' : 'pending'} onChange={(e) => setPaid(e.target.value === 'paid')}>
                  <option value="pending">Pendiente</option>
                  <option value="paid">Pagado</option>
                </select>
              </div>
            </>
          )}
          <div className="form-group">
            <label htmlFor="ev-reminder">Avisar</label>
            <select id="ev-reminder" value={reminder} onChange={(e) => setReminder(e.target.value)}>
              <option value="1_day_before">El día antes</option>
              <option value="same_day">El mismo día</option>
              <option value="2_days_before">2 días antes</option>
              <option value="1_week_before">1 semana antes</option>
              <option value="none">Sin aviso</option>
            </select>
          </div>
          <div className="form-group form-group-wide">
            <label htmlFor="ev-note">Nota (opcional)</label>
            <input
              id="ev-note"
              type="text"
              placeholder="Ej. Lugar, hora, regalo..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <div className="form-group">
            <label className="checkbox-row" style={{ marginTop: 0 }}>
              <input
                type="checkbox"
                checked={addToCalendar}
                onChange={(e) => setAddToCalendar(e.target.checked)}
              />
              <span>Añadir a Google Calendar</span>
            </label>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary">Guardar Evento</button>
          </div>
        </form>
        )}
      </section>

      <section className="payments-list-card">
        <div className="list-header">
          <h3>Próximos Eventos</h3>
          <div className="list-filters">
            <select value={filterPaid} onChange={(e) => setFilterPaid(e.target.value)}>
              <option value="all">Todos</option>
              <option value="pending">Pendientes de pago</option>
              <option value="paid">Pagados</option>
            </select>
          </div>
        </div>

        <div className="table-responsive">
          <table className="payments-table">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Evento</th>
                <th>Quién paga</th>
                <th>Importe</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filteredEvents.map((ev) => (
                <tr key={ev.id}>
                  <td>{ev.date.split('-').reverse().join('/')}</td>
                  <td>
                    <strong>{ev.title}</strong>
                    {ev.reminder && ev.reminder !== 'none' && (
                      <div style={{ fontSize: '0.74rem', color: 'var(--primary)' }}>
                        Aviso: {REMINDER_LABELS[ev.reminder] || ev.reminder}
                      </div>
                    )}
                    {ev.permissionStatus === 'pending' && (
                      <div style={{ fontSize: '0.74rem', color: '#b45309', fontWeight: 600 }}>
                        ⏳ Pendiente de permiso
                      </div>
                    )}
                    {ev.permissionStatus === 'rejected' && (
                      <div style={{ fontSize: '0.74rem', color: '#b91c1c', fontWeight: 600 }}>
                        ❌ Permiso rechazado
                      </div>
                    )}
                    {ev.note && <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{ev.note}</div>}
                  </td>
                  <td>{PAYER_LABELS[ev.payer] || ev.payer}</td>
                  <td style={{ fontWeight: 600 }}>{ev.amount > 0 ? formatCurrency(ev.amount) : '—'}</td>
                  <td>
                    {ev.amount > 0 ? (
                      <span
                        className={`status-pill ${ev.paid ? 'status-paid' : 'status-pending'}`}
                        title="Haz clic para cambiar estado"
                        onClick={() => onTogglePaid(ev.id)}
                      >
                        {ev.paid ? 'Pagado' : 'Pendiente'}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>Sin coste</span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      {ev.permissionStatus === 'pending' && ev.createdBy !== currentUser && onRespondPermission && (
                        <>
                          <button className="btn btn-primary btn-sm" onClick={() => onRespondPermission(ev.id, 'approved')}>
                            Aceptar
                          </button>
                          <button className="btn btn-danger btn-sm" onClick={() => onRespondPermission(ev.id, 'rejected')}>
                            Rechazar
                          </button>
                        </>
                      )}
                      <a
                        className="btn btn-secondary btn-sm"
                        target="_blank"
                        rel="noopener noreferrer"
                        href={getGoogleCalendarUrl(ev.date, ev.title, ev.note)}
                      >
                        Google Cal
                      </a>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        title="Compatible con iPhone, iPad, Mac y Outlook"
                        onClick={() => downloadIcsEvent(ev.date, ev.title, ev.note)}
                      >
                        iPhone (.ics)
                      </button>
                      <button className="btn btn-danger btn-sm" onClick={() => onDeleteEvent(ev.id)}>
                        Eliminar
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredEvents.length === 0 && (
            <p className="empty-state">No hay eventos agendados todavía.</p>
          )}
        </div>
      </section>

      <section className="payments-list-card" style={{ marginTop: '20px' }}>
        <h3>Historial y resumen de la app</h3>
        <div className="summary-grid" style={{ marginBottom: '16px' }}>
          <div className="summary-card">
            <span className="summary-label">Cambios de días</span>
            <strong>{changeHistory.length}</strong>
          </div>
          <div className="summary-card">
            <span className="summary-label">Días pendientes de devolver</span>
            <strong>{changeHistory.filter((h) => h.compensationType === 'owed' && !h.returned).length}</strong>
          </div>
          <div className="summary-card">
            <span className="summary-label">Pagos registrados</span>
            <strong>{payments.length}</strong>
          </div>
          <div className="summary-card">
            <span className="summary-label">Eventos / Excursiones</span>
            <strong>{events.length}</strong>
          </div>
        </div>

        {changeHistory.length > 0 && (
          <div style={{ marginBottom: '16px' }}>
            <h4 style={{ marginBottom: '8px' }}>Cambios de días</h4>
            <div className="change-requests-list">
              {changeHistory.map((h) => {
                const [y, m, d] = h.dateKey.split('-');
                const targetLabel = h.targetCustody === 'me' ? parent1Name : h.targetCustody === 'mom' ? parent2Name : 'Sin asignar';
                const swapText = h.compensationType === 'swap' && h.exchangeDate
                  ? `Intercambiado por ${h.exchangeDate.split('-').reverse().join('/')}`
                  : h.returned
                    ? 'Devuelto ✅'
                    : 'A devolver ⏳';
                return (
                  <div key={h.id} className="change-request-item" style={{ background: '#f8fafc', borderColor: 'var(--border)' }}>
                    <div className="change-request-info">
                      <strong>{`${d}/${m}/${y}`}</strong> → Pasó a <strong>{targetLabel}</strong>
                      <span className="change-request-meta">
                        {swapText}{h.reason ? ` · Motivo: ${h.reason}` : ''}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {payments.length > 0 && (
          <div>
            <h4 style={{ marginBottom: '8px' }}>Últimos pagos</h4>
            <div className="change-requests-list">
              {payments.slice(0, 5).map((p) => (
                <div key={p.id} className="change-request-item" style={{ background: '#f8fafc', borderColor: 'var(--border)' }}>
                  <div className="change-request-info">
                    <strong>{p.concept || 'Pago'}</strong> · {formatCurrency(Number(p.amount) || 0)}
                    <span className="change-request-meta">
                      {p.date ? p.date.split('-').reverse().join('/') : ''} · {p.confirmedByReceiver ? 'Confirmado ✅' : 'Pendiente ⏳'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
