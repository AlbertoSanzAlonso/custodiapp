import { useState } from 'react';
import { sendAppEmail } from '../lib/email.js';

function MiniCalendarPicker({ selectedDates, onToggleDate, initialDateKey }) {
  const baseDate = initialDateKey ? new Date(initialDateKey + 'T12:00:00') : new Date();
  const [viewYear, setViewYear] = useState(baseDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(baseDate.getMonth());

  const monthNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const dayNames = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

  const firstDay = new Date(viewYear, viewMonth, 1);
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    const key = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, key });
  }

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div style={{ border: '1px solid var(--border, #d1d5db)', borderRadius: '10px', padding: '10px', background: 'var(--bg-card, #fff)', marginTop: '6px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
        <button type="button" className="btn btn-secondary btn-sm" onClick={prevMonth}>◀</button>
        <strong style={{ fontSize: '0.9rem' }}>{monthNames[viewMonth]} {viewYear}</strong>
        <button type="button" className="btn btn-secondary btn-sm" onClick={nextMonth}>▶</button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px', textAlign: 'center', fontSize: '0.78rem' }}>
        {dayNames.map((dn) => (
          <div key={dn} style={{ fontWeight: 600, opacity: 0.65 }}>{dn}</div>
        ))}
        {cells.map((cell, idx) => {
          if (!cell) return <div key={`empty-${idx}`} />;
          const isSelected = selectedDates.includes(cell.key);
          return (
            <button
              key={cell.key}
              type="button"
              onClick={() => onToggleDate(cell.key)}
              style={{
                padding: '6px 0',
                borderRadius: '6px',
                border: isSelected ? '1.5px solid var(--primary, #2563eb)' : '1px solid transparent',
                background: isSelected ? 'var(--primary, #2563eb)' : 'transparent',
                color: isSelected ? '#fff' : 'inherit',
                fontWeight: isSelected ? 700 : 400,
                cursor: 'pointer'
              }}
            >
              {cell.day}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function ChangeProposalModal({
  dateKey,
  currentCustody,
  parent1Name,
  parent2Name,
  onSubmit,
  onClose
}) {
  const defaultTarget = currentCustody === 'me' ? 'mom' : 'me';
  const [selectedDates, setSelectedDates] = useState(dateKey ? [dateKey] : []);
  const [showDaysCalendar, setShowDaysCalendar] = useState(false);
  const [targetCustody, setTargetCustody] = useState(defaultTarget);
  const [compensationType, setCompensationType] = useState('owed'); // 'owed' | 'swap'
  const [exchangeDates, setExchangeDates] = useState([]);
  const [showExchangeCalendar, setShowExchangeCalendar] = useState(true);
  const [reason, setReason] = useState('');
  const [notifyVia, setNotifyVia] = useState('whatsapp'); // 'whatsapp' | 'email' | 'none'
  const savedPhone = localStorage.getItem('noapp_partner_phone') || '';
  const [phone, setPhone] = useState(savedPhone);

  if (!dateKey) return null;

  const [y, m, d] = dateKey.split('-').map(Number);
  const formattedDate = new Date(y, m - 1, d).toLocaleDateString('es-ES', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const toggleSelectedDate = (key) => {
    setSelectedDates((prev) => {
      if (prev.includes(key)) {
        return prev.length > 1 ? prev.filter((k) => k !== key) : prev;
      }
      return [...prev, key].sort();
    });
  };

  const toggleExchangeDate = (key) => {
    setExchangeDates((prev) => (
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key].sort()
    ));
  };

  const pendingReturnCount = compensationType === 'swap'
    ? Math.max(0, selectedDates.length - exchangeDates.length)
    : selectedDates.length;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (selectedDates.length === 0) return;
    if (compensationType === 'swap' && exchangeDates.length === 0) return;

    selectedDates.forEach((dKey, idx) => {
      const pairedExchange = compensationType === 'swap' ? (exchangeDates[idx] || null) : null;
      onSubmit({
        dateKey: dKey,
        targetCustody,
        compensationType: pairedExchange ? 'swap' : 'owed',
        exchangeDate: pairedExchange,
        reason: reason.trim()
      });
    });

    const targetName = targetCustody === 'me' ? parent1Name : targetCustody === 'mom' ? parent2Name : 'Compartido';
    const datesSummary = selectedDates.map((k) => k.split('-').reverse().join('/')).join(', ');
    const msg = `👋 ¡Hola! Te he enviado una propuesta de cambio en *CustodiApp* para el/los día(s) *${datesSummary}* (pasar a *${targetName}*)${reason.trim() ? `\n📝 Motivo: ${reason.trim()}` : ''}.\n\nCuando puedas, échale un vistazo aquí para validarlo:\n${window.location.origin} 📅✨`;

    if (notifyVia === 'whatsapp' || notifyVia === 'both') {
      const digits = phone.replace(/\D/g, '');
      const fullPhone = digits.length === 9 ? `34${digits}` : digits;
      if (fullPhone) localStorage.setItem('noapp_partner_phone', fullPhone);
      window.open(`https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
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
          subject: 'CustodiApp: Solicitud de cambio',
          text: msg
        }).then((ok) => {
          if (!ok) {
            window.location.href = `mailto:${encodeURIComponent(partnerEmail.trim())}?subject=${encodeURIComponent('CustodiApp: Solicitud de cambio')}&body=${encodeURIComponent(msg)}`;
          }
        });
      }
    }

    onClose();
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content">
        <div className="modal-header">
          <h3>Proponer cambio de día</h3>
          <button className="btn-close" aria-label="Cerrar" onClick={onClose}>&times;</button>
        </div>
        <p className="modal-date">{formattedDate}</p>

        <form onSubmit={handleSubmit} className="auth-form" style={{ marginTop: 0 }}>
          <div className="form-group">
            <label>Días a cambiar ({selectedDates.length})</label>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setShowDaysCalendar((v) => !v)}
            >
              {showDaysCalendar ? 'Ocultar calendario' : '📅 Añadir o quitar días en calendario'}
            </button>
            {showDaysCalendar && (
              <MiniCalendarPicker
                selectedDates={selectedDates}
                onToggleDate={toggleSelectedDate}
                initialDateKey={dateKey}
              />
            )}
          </div>

          <div className="form-group">
            <label>Pasar {selectedDates.length > 1 ? 'estos días' : 'este día'} a</label>
            <select value={targetCustody} onChange={(e) => setTargetCustody(e.target.value)}>
              <option value="me">{parent1Name}</option>
              <option value="mom">{parent2Name}</option>
              <option value="shared">Compartido</option>
            </select>
          </div>

          <div className="form-group">
            <label>Compensación</label>
            <select value={compensationType} onChange={(e) => setCompensationType(e.target.value)}>
              <option value="owed">Queda a devolver (pendiente)</option>
              <option value="swap">Intercambiar por otro(s) día(s) concreto(s)</option>
            </select>
          </div>

          {compensationType === 'swap' && (
            <div className="form-group">
              <label>Días que se entregan a cambio ({exchangeDates.length} de {selectedDates.length})</label>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setShowExchangeCalendar((v) => !v)}
              >
                {showExchangeCalendar ? 'Ocultar calendario' : '📅 Seleccionar días en calendario'}
              </button>
              {showExchangeCalendar && (
                <MiniCalendarPicker
                  selectedDates={exchangeDates}
                  onToggleDate={toggleExchangeDate}
                  initialDateKey={dateKey}
                />
              )}
              {pendingReturnCount > 0 && (
                <p style={{ fontSize: '0.82rem', color: '#b45309', marginTop: '6px' }}>
                  Quedarán {pendingReturnCount} día{pendingReturnCount === 1 ? '' : 's'} pendiente{pendingReturnCount === 1 ? '' : 's'} por devolver.
                </p>
              )}
            </div>
          )}

          <div className="form-group">
            <label>Motivo (opcional)</label>
            <input
              type="text"
              placeholder="Ej. Viaje, evento familiar..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>

          <div className="form-group">
            <label>Solicitar validación por</label>
            <select value={notifyVia} onChange={(e) => setNotifyVia(e.target.value)}>
              <option value="whatsapp">WhatsApp</option>
              <option value="email">Correo electrónico</option>
              <option value="both">WhatsApp y Correo electrónico</option>
              <option value="none">Solo guardar en la app</option>
            </select>
          </div>

          {(notifyVia === 'whatsapp' || notifyVia === 'both') && !savedPhone && (
            <div className="form-group">
              <label>Teléfono del otro progenitor (se guardará para próximos envíos)</label>
              <input
                type="tel"
                placeholder="34600112233"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                required
              />
            </div>
          )}

          <div className="modal-footer" style={{ marginTop: '8px' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn btn-primary btn-sm">Enviar propuesta</button>
          </div>
        </form>
      </div>
    </div>
  );
}
