import { useState, useEffect } from 'react';

export default function NoteModal({ dateKey, initialNote, onSave, onDelete, onClose }) {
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
          <h3>Nota del día</h3>
          <button className="btn-close" aria-label="Cerrar" onClick={onClose}>&times;</button>
        </div>
        <p className="modal-date">{formattedDate}</p>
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
