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
  const [photo, setPhoto] = useState('');

  useEffect(() => {
    setText(initialNote || '');
    try {
      const map = JSON.parse(localStorage.getItem('noapp_day_photos') || '{}');
      setPhoto(dateKey ? (map[dateKey] || '') : '');
    } catch {
      setPhoto('');
    }
  }, [initialNote, dateKey]);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      setPhoto(dataUrl);
      try {
        const map = JSON.parse(localStorage.getItem('noapp_day_photos') || '{}');
        map[dateKey] = dataUrl;
        localStorage.setItem('noapp_day_photos', JSON.stringify(map));
      } catch {
        // ignore storage quota errors
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePhoto = () => {
    setPhoto('');
    try {
      const map = JSON.parse(localStorage.getItem('noapp_day_photos') || '{}');
      delete map[dateKey];
      localStorage.setItem('noapp_day_photos', JSON.stringify(map));
    } catch {
      // ignore
    }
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
        <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <label className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>
            📷 {photo ? 'Cambiar fotografía' : 'Subir fotografía del día'}
            <input type="file" accept="image/*" hidden onChange={handlePhotoChange} />
          </label>
          {photo && (
            <div style={{ position: 'relative', display: 'inline-block', maxWidth: '100%' }}>
              <img
                src={photo}
                alt="Foto del día"
                style={{ maxWidth: '100%', maxHeight: '180px', borderRadius: '8px', objectFit: 'cover' }}
              />
              <button
                type="button"
                className="btn btn-danger btn-sm"
                style={{ position: 'absolute', top: '6px', right: '6px' }}
                onClick={handleRemovePhoto}
              >
                ✕
              </button>
            </div>
          )}
        </div>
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
