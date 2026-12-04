import { useState, useMemo } from 'react';

function formatCurrency(num) {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency: 'EUR'
  }).format(num);
}

export default function EventsTab({
  events,
  parent1Name = 'Progenitor 1',
  parent2Name = 'Progenitor 2',
  onAddEvent,
  onTogglePaid,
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
  const [filterPaid, setFilterPaid] = useState('all');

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

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!date || !title.trim()) return;
    const numAmount = payer === 'none' ? 0 : parseFloat(amount) || 0;

    onAddEvent({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      date,
      title: title.trim(),
      payer,
      amount: numAmount,
      paid: numAmount === 0 ? true : paid,
      note: note.trim()
    });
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
        <h3>Agendar Evento</h3>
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
          <div className="form-actions">
            <button type="submit" className="btn btn-primary">Guardar Evento</button>
          </div>
        </form>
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
                    <button className="btn btn-danger btn-sm" onClick={() => onDeleteEvent(ev.id)}>
                      Eliminar
                    </button>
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
    </main>
  );
}
