export async function sendAppEmail({ to, subject, text, html }) {
  try {
    const res = await fetch('/api/send-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, subject, text, html })
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al enviar correo');
    }
    return true;
  } catch (err) {
    console.warn('Fallo envío por /api/send-email:', err.message);
    return false;
  }
}
