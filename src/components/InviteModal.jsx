import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase.js';

export default function InviteModal({ familyId, currentUserRole, userId, onClose }) {
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState(() => localStorage.getItem('noapp_partner_phone') || '');
  const [showWhatsapp, setShowWhatsapp] = useState(false);
  const [inviteLink, setInviteLink] = useState('');
  const [pendingId, setPendingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const otherRole = currentUserRole === 'me' ? 'mom' : 'me';

  useEffect(() => {
    if (!supabase || !familyId) return;
    supabase
      .from('family_invitations')
      .select('*')
      .eq('family_id', familyId)
      .eq('status', 'pending')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          setPendingId(data.id);
          setEmail(data.invited_email);
          setInviteLink(`${window.location.origin}${window.location.pathname}?invite=${data.token}`);
        }
      });
  }, [familyId]);

  const handleCreateInvite = async (e, openMail = true) => {
    if (e) e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (pendingId) {
        await supabase.from('family_invitations').delete().eq('id', pendingId);
      }
      const token = crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2);
      const { data: inserted, error: insertError } = await supabase
        .from('family_invitations')
        .insert({
          family_id: familyId,
          invited_email: (email.trim() || 'invitado@pendiente').toLowerCase(),
          role: otherRole,
          token,
          created_by: userId
        })
        .select()
        .single();
      if (insertError) throw insertError;
      if (inserted) setPendingId(inserted.id);
      const url = `${window.location.origin}${window.location.pathname}?invite=${token}`;
      setInviteLink(url);
      if (openMail && email.trim()) {
        const subject = encodeURIComponent('Solicitud de conexión familiar en CustodiApp');
        const body = encodeURIComponent(
          `Hola,\n\nTe envío esta solicitud para conectarnos en CustodiApp y compartir el calendario de custodia, eventos y pagos.\n\nAcepta la invitación entrando en este enlace:\n${url}`
        );
        window.location.href = `mailto:${encodeURIComponent(email.trim())}?subject=${subject}&body=${body}`;
      }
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
              <div className="modal-footer-right">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={loading}
                  onClick={() => handleCreateInvite(null, false)}
                >
                  Ver enlace
                </button>
                <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
                  {loading ? 'Enviando...' : 'Enviar por correo'}
                </button>
              </div>
            </div>
          </form>
        ) : (
          <div className="auth-form">
            <p className="auth-success">¡Invitación creada! Comparte este enlace:</p>
            <input
              type="text"
              readOnly
              className="invite-link-input"
              value={inviteLink}
              onClick={(e) => e.target.select()}
            />
            <div className="invite-actions-grid">
              <button type="button" className="btn btn-secondary" onClick={handleCopy}>
                {copied ? '✅ ¡Copiado!' : '📋 Copiar enlace'}
              </button>
              <button
                type="button"
                className={`btn ${showWhatsapp ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setShowWhatsapp((s) => !s)}
              >
                💬 WhatsApp
              </button>
              <a
                className="btn btn-primary"
                href={`mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent('Invitación a CustodiApp')}&body=${encodeURIComponent(`Únete a nuestro calendario familiar en CustodiApp usando este enlace:\n\n${inviteLink}`)}`}
              >
                ✉️ Email
              </a>
            </div>

            {showWhatsapp && (
              <div className="form-group" style={{ marginTop: '4px' }}>
                <label htmlFor="invite-phone">Teléfono para WhatsApp (ej. 600112233)</label>
                <div className="addon-row">
                  <input
                    id="invite-phone"
                    type="tel"
                    placeholder="600112233"
                    value={phone}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPhone(val);
                      const digits = val.replace(/\D/g, '');
                      if (digits) localStorage.setItem('noapp_partner_phone', digits.length === 9 ? `34${digits}` : digits);
                    }}
                  />
                  <a
                    className="btn btn-primary btn-sm"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={(() => {
                      const digits = phone.replace(/\D/g, '');
                      const fullPhone = digits.length === 9 ? `34${digits}` : digits;
                      return `https://wa.me/${fullPhone}?text=${encodeURIComponent(`👋 ¡Hola! Estoy usando *CustodiApp* para organizar de forma clara y sencilla nuestro calendario, eventos y pagos.\n\n✨ Te invito a unirte a nuestro espacio familiar desde este enlace:\n${inviteLink}\n\n¡Así lo tendremos todo al día juntos! 📅💙`)}`;
                    })()}
                  >
                    Enviar
                  </a>
                </div>
              </div>
            )}
            <button
              type="button"
              className="btn-link"
              style={{ textAlign: 'left', marginTop: '4px' }}
              onClick={() => setInviteLink('')}
            >
              Cambiar email o generar nuevo enlace
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
