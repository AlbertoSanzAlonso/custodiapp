import { useState, useEffect } from 'react';

export default function NoteModal({
  dateKey,
  initialNote,
  dayEvents = [],
  onSave,
  onDelete,
  onAddEventForDay,
  onAddPaymentForDay,
  onClose
}) {
  const [text, setText] = useState(initialNote || '');

  useEffect(() => {
    setText(initialNote || '');
  }, [initialNote, dateKey]);

  if (!dateKey) return null;

  const [y, m, d] = dateKey.split('-').map(Number);
  const formattedDate = new Date(y, m - 1, d).toLocaleDateString('es-ES', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  return (
    <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content">
        <div className="modal-header">
          <h3>Eventos y nota del día</h3>
          <button className="btn-close" aria-label="Cerrar" onClick={onClose}>&times;</button>
        </div>
        <p className="modal-date">{formattedDate}</p>

        {(onAddEventForDay || onAddPaymentForDay) && (
          <div style={{ display: 'flex', gap: '8px', marginBottom: '12px', flexWrap: 'wrap' }}>
            {onAddEventForDay && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => onAddEventForDay(dateKey)}>
                + Evento / Actividad
              </button>
            )}
            {onAddPaymentForDay && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => onAddPaymentForDay(dateKey)}>
                + Pago
              </button>
            )}
          </div>
        )}

        {dayEvents.length > 0 && (
          <div className="addons-box" style={{ marginBottom: '12px' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Eventos del día ({dayEvents.length})
            </span>
            {dayEvents.map((ev) => (
              <div key={ev.id} style={{ fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                <span>🎉 <strong>{ev.title}</strong>{ev.note ? ` — ${ev.note}` : ''}</span>
                {ev.amount > 0 && (
                  <span className={`status-pill ${ev.paid ? 'status-paid' : 'status-pending'}`}>
                    {ev.amount.toFixed(2)} € · {ev.paid ? 'Pagado' : 'Pendiente'}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        <textarea
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ej. Recogida a las 17:00 en el colegio, cita pediatra..."
          autoFocus
        />
        <div className="modal-footer">
          <button className="btn btn-danger btn-sm" onClick={() => onDelete(dateKey)}>
            Borrar nota
          </button>
          <div className="modal-footer-right">
            <button className="btn btn-secondary btn-sm" onClick={onClose}>Cancelar</button>
            <button className="btn btn-primary btn-sm" onClick={() => onSave(dateKey, text.trim())}>
              Guardar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
