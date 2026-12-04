import { useState } from 'react';
import { supabase } from '../lib/supabase.js';

export default function InviteModal({ familyId, currentUserRole, userId, onClose }) {
  const [email, setEmail] = useState('');
  const [inviteLink, setInviteLink] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const otherRole = currentUserRole === 'me' ? 'mom' : 'me';

  const handleCreateInvite = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const token = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
      const { error: insertError } = await supabase.from('family_invitations').insert({
        family_id: familyId,
        invited_email: email.trim().toLowerCase(),
        role: otherRole,
        token,
        created_by: userId
      });
      if (insertError) throw insertError;
      const url = `${window.location.origin}${window.location.pathname}?invite=${token}`;
      setInviteLink(url);
      const subject = encodeURIComponent('Solicitud de conexión familiar en CustodiApp');
      const body = encodeURIComponent(
        `Hola,\n\nTe envío esta solicitud para conectarnos en CustodiApp y compartir el calendario de custodia, eventos y pagos.\n\nAcepta la invitación entrando en este enlace:\n${url}`
      );
      window.location.href = `mailto:${encodeURIComponent(email.trim())}?subject=${subject}&body=${body}`;
    } catch (err) {
      setError(err.message || 'No se pudo generar la invitación');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content">
        <div className="modal-header">
          <h3>Invitar al otro progenitor</h3>
          <button className="btn-close" aria-label="Cerrar" onClick={onClose}>&times;</button>
        </div>

        {!inviteLink ? (
          <form onSubmit={handleCreateInvite} className="auth-form">
            <p className="subtitle" style={{ marginBottom: '10px' }}>
              Introduce el email del otro progenitor para generar su enlace de invitación privado.
            </p>
            <div className="form-group">
              <label htmlFor="invite-email">Email del otro progenitor</label>
              <input
                id="invite-email"
                type="email"
                placeholder="otro@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            {error && <p className="auth-error">{error}</p>}
            <div className="modal-footer" style={{ marginTop: '14px' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Cancelar</button>
              <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
                {loading ? 'Enviando...' : 'Enviar solicitud por correo'}
              </button>
            </div>
          </form>
        ) : (
          <div className="auth-form">
            <p className="auth-success">¡Invitación creada! Comparte este enlace con {email}:</p>
            <input type="text" readOnly value={inviteLink} onClick={(e) => e.target.select()} />
            <div className="modal-footer" style={{ marginTop: '12px' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleCopy}>
                {copied ? '¡Copiado!' : 'Copiar enlace'}
              </button>
              <a
                className="btn btn-secondary btn-sm"
                target="_blank"
                rel="noopener noreferrer"
                href={`https://wa.me/?text=${encodeURIComponent(`Hola, únete a nuestro calendario familiar en CustodiApp desde este enlace:\n${inviteLink}`)}`}
              >
                WhatsApp
              </a>
              <a
                className="btn btn-primary btn-sm"
                href={`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Invitación a CustodiApp')}&body=${encodeURIComponent(`Únete a nuestro calendario familiar en CustodiApp usando este enlace:\n\n${inviteLink}`)}`}
              >
                Email
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
