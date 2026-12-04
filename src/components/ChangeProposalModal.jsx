import { useState } from 'react';
import { sendAppEmail } from '../lib/email.js';

export default function ChangeProposalModal({
  dateKey,
  currentCustody,
  parent1Name,
  parent2Name,
  onSubmit,
  onClose
}) {
  const defaultTarget = currentCustody === 'me' ? 'mom' : 'me';
  const [targetCustody, setTargetCustody] = useState(defaultTarget);
  const [compensationType, setCompensationType] = useState('owed'); // 'owed' | 'swap'
  const [exchangeDate, setExchangeDate] = useState('');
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

  const handleSubmit = (e) => {
    e.preventDefault();
    if (compensationType === 'swap' && !exchangeDate) return;
    onSubmit({
      dateKey,
      targetCustody,
      compensationType,
      exchangeDate: compensationType === 'swap' ? exchangeDate : null,
      reason: reason.trim()
    });

    const targetName = targetCustody === 'me' ? parent1Name : targetCustody === 'mom' ? parent2Name : 'Compartido';
    const msg = `👋 ¡Hola! Te he enviado una propuesta de cambio en *CustodiApp* para el *${d}/${m}/${y}* (pasar a *${targetName}*)${reason.trim() ? `\n📝 Motivo: ${reason.trim()}` : ''}.\n\nCuando puedas, échale un vistazo aquí para validarlo:\n${window.location.origin} 📅✨`;

    if (notifyVia === 'whatsapp') {
      const digits = phone.replace(/\D/g, '');
      const fullPhone = digits.length === 9 ? `34${digits}` : digits;
      if (fullPhone) localStorage.setItem('noapp_partner_phone', fullPhone);
      window.open(`https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
    } else if (notifyVia === 'email') {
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
            <label>Pasar este día a</label>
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
              <option value="swap">Intercambiar por otro día concreto</option>
            </select>
          </div>

          {compensationType === 'swap' && (
            <div className="form-group">
              <label>Día que se entrega a cambio</label>
              <input
                type="date"
                value={exchangeDate}
                onChange={(e) => setExchangeDate(e.target.value)}
                required
              />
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
              <option value="none">Solo guardar en la app</option>
            </select>
          </div>

          {notifyVia === 'whatsapp' && !savedPhone && (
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
