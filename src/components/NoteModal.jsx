import { useState, useEffect } from 'react';

export default function NoteModal({
  dateKey,
  initialNote,
  initialPhoto = '',
  initialDayType = '',
  dayEvents = [],
  dayPayments = [],
  onSave,
  onDelete,
  onAddEventForDay,
  onEditEvent,
  onAddPaymentForDay,
  onEditPayment,
  onDeletePayment,
  onClose
}) {
  const [text, setText] = useState(initialNote || '');
  const [photo, setPhoto] = useState(initialPhoto || '');
  const [dayType, setDayType] = useState(initialDayType || '');
  const [zoomed, setZoomed] = useState(false);

  useEffect(() => {
    setText(initialNote || '');
    setPhoto(initialPhoto || '');
    setDayType(initialDayType || '');
    setZoomed(false);
  }, [initialNote, initialPhoto, initialDayType, dateKey]);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setPhoto(String(reader.result || ''));
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setPhoto('');
    setZoomed(false);
  };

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
              <div key={ev.id} style={{ fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                <span>🎉 <strong>{ev.title}</strong>{ev.note ? ` — ${ev.note}` : ''}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {ev.amount > 0 && (
                    <span className={`status-pill ${ev.paid ? 'status-paid' : 'status-pending'}`}>
                      {ev.amount.toFixed(2)} € · {ev.paid ? 'Pagado' : 'Pendiente'}
                    </span>
                  )}
                  {onEditEvent && (
                    <button type="button" className="btn btn-secondary btn-sm" style={{ padding: '2px 8px', fontSize: '0.75rem' }} onClick={() => onEditEvent(ev)}>
                      Editar
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {dayPayments.length > 0 && (
          <div className="addons-box" style={{ marginBottom: '12px' }}>
            <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-muted)' }}>
              Pagos del día ({dayPayments.length})
            </span>
            {dayPayments.map((p) => (
              <div key={p.id} style={{ fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span>💶 <strong>{p.concept}</strong> — {Number(p.amount).toFixed(2)} €</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span className={`status-pill ${p.status === 'paid' ? 'status-paid' : 'status-pending'}`}>
                    {p.status === 'paid' ? 'Pagado' : 'Pendiente'}
                  </span>
                  {onEditPayment && (
                    <button type="button" className="btn btn-secondary btn-sm" style={{ padding: '2px 8px', fontSize: '0.75rem' }} onClick={() => onEditPayment(p)}>
                      Modificar
                    </button>
                  )}
                  {onDeletePayment && (
                    <button type="button" className="btn btn-danger btn-sm" style={{ padding: '2px 8px', fontSize: '0.75rem' }} onClick={() => onDeletePayment(p.id)}>
                      Eliminar
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="form-group" style={{ marginBottom: '12px' }}>
          <label style={{ fontSize: '0.82rem', fontWeight: 600 }}>Tipo de día</label>
          <select value={dayType} onChange={(e) => setDayType(e.target.value)}>
            <option value="">Automático (según calendario)</option>
            <option value="school">Cole</option>
            <option value="free">Libre</option>
            <option value="vacation">Vacaciones</option>
            <option value="holiday">Festivo</option>
          </select>
        </div>

        <textarea
          rows={4}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Ej. Recogida a las 17:00 en el colegio, cita pediatra..."
          autoFocus
        />
        <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
            <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
              📷 {photo ? 'Cambiar fotografía' : 'Subir fotografía del día'}
              <input type="file" accept="image/*" hidden onChange={handlePhotoChange} />
            </label>
            {photo && (
              <>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setZoomed(true)}>
                  🔍 Ampliar
                </button>
                <a
                  href={photo}
                  download={`foto-${dateKey}.jpg`}
                  className="btn btn-secondary btn-sm"
                  style={{ textDecoration: 'none' }}
                >
                  ⬇️ Descargar
                </a>
              </>
            )}
          </div>
          {photo && (
            <div style={{ position: 'relative', display: 'inline-block', maxWidth: '100%' }}>
              <img
                src={photo}
                alt="Foto del día"
                onClick={() => setZoomed(true)}
                style={{ maxWidth: '100%', maxHeight: '180px', borderRadius: '8px', objectFit: 'cover', cursor: 'zoom-in' }}
              />
              <button
                type="button"
                className="btn btn-danger btn-sm"
                style={{ position: 'absolute', top: '6px', right: '6px' }}
                onClick={handleRemovePhoto}
                title="Quitar fotografía"
              >
                ✕
              </button>
            </div>
          )}
        </div>
        <div className="modal-footer">
          {(initialNote || initialPhoto) && (
            <button className="btn btn-danger btn-sm" onClick={() => onDelete(dateKey)}>
              Borrar nota
            </button>
          )}
          <div className="modal-footer-right">
            <button className="btn btn-secondary btn-sm" onClick={onClose}>Cancelar</button>
            <button className="btn btn-primary btn-sm" onClick={() => onSave(dateKey, text.trim(), photo)}>
              Guardar
            </button>
          </div>
        </div>
      </div>
      {zoomed && photo && (
        <div
          onClick={() => setZoomed(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.85)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            cursor: 'zoom-out'
          }}
        >
          <img
            src={photo}
            alt="Foto ampliada"
            style={{ maxWidth: '95vw', maxHeight: '90vh', borderRadius: '10px', objectFit: 'contain' }}
          />
        </div>
      )}
    </div>
  );
}
