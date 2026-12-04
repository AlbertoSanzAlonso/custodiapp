import { useState } from 'react';
import { supabase } from '../lib/supabase.js';

export default function AuthScreen({ inviteToken }) {
  const savedCreds = (() => {
    try {
      return JSON.parse(localStorage.getItem('noapp_remember_credentials') || 'null');
    } catch {
      return null;
    }
  })();

  const [isRegister, setIsRegister] = useState(Boolean(inviteToken));
  const [email, setEmail] = useState(savedCreds?.email || '');
  const [password, setPassword] = useState(savedCreds?.password || '');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [rememberMe, setRememberMe] = useState(Boolean(savedCreds));
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);

    try {
      if (isRegister) {
        if (password !== confirmPassword) {
          throw new Error('Las contraseñas no coinciden.');
        }
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin + window.location.search,
            data: { display_name: displayName.trim() || email.split('@')[0] }
          }
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setMessage('Cuenta creada. Revisa tu correo para verificar tu email y luego inicia sesión.');
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password
        });
        if (signInError) throw signInError;
        if (rememberMe) {
          localStorage.setItem('noapp_remember_credentials', JSON.stringify({ email, password }));
        } else {
          localStorage.removeItem('noapp_remember_credentials');
        }
      }
    } catch (err) {
      setError(err.message || 'Error de autenticación');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    setError('');
    setMessage('');
    if (!email.trim()) {
      setError('Escribe tu email arriba para enviarte el enlace de recuperación.');
      return;
    }
    setLoading(true);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin
      });
      if (resetError) throw resetError;
      setMessage('Te hemos enviado un correo para restablecer tu contraseña.');
    } catch (err) {
      setError(err.message || 'No se pudo enviar el correo de recuperación');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">
        <img src="/logo.png" alt="CustodiApp" className="auth-logo" />
        <p className="subtitle" style={{ textAlign: 'center' }}>
          {inviteToken
            ? 'Has recibido una invitación familiar. Regístrate o inicia sesión para unirte.'
            : 'Calendario de custodia compartido y control de manutención'}
        </p>

        <form onSubmit={handleSubmit} className="auth-form">
          {isRegister && (
            <div className="form-group">
              <label htmlFor="auth-name">Tu nombre</label>
              <input
                id="auth-name"
                type="text"
                placeholder="Ej. Alberto"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              placeholder="tu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="auth-password">Contraseña</label>
            <input
              id="auth-password"
              type="password"
              placeholder="Mínimo 6 caracteres"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {isRegister && (
            <div className="form-group">
              <label htmlFor="auth-confirm-password">Confirmar contraseña</label>
              <input
                id="auth-confirm-password"
                type="password"
                placeholder="Repite la contraseña"
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
              />
            </div>
          )}

          {!isRegister && (
            <label className="checkbox-row" style={{ marginTop: 0 }}>
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
              <span>Recordar usuario y contraseña</span>
            </label>
          )}

          {error && <p className="auth-error">{error}</p>}
          {message && <p className="auth-success">{message}</p>}

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Procesando...' : isRegister ? 'Crear cuenta' : 'Iniciar sesión'}
          </button>
        </form>

        <button
          type="button"
          className="btn-link"
          onClick={() => {
            setIsRegister((r) => !r);
            setError('');
            setMessage('');
          }}
        >
          {isRegister ? '¿Ya tienes cuenta? Inicia sesión' : '¿No tienes cuenta? Regístrate'}
        </button>

        {!isRegister && (
          <button
            type="button"
            className="btn-link"
            style={{ display: 'block', marginTop: '8px' }}
            onClick={handleResetPassword}
            disabled={loading}
          >
            ¿Olvidaste tu contraseña?
          </button>
        )}

        <p style={{ marginTop: '18px', fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          Por <strong>asanzdev</strong>
        </p>
      </div>
    </div>
  );
}
