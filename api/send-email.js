import nodemailer from 'nodemailer';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { to, subject, text, html } = req.body || {};
  if (!to || !subject || (!text && !html)) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  const smtpUser = process.env.SMTP_USER || 'hola@custodiapp.online';
  const smtpPass = process.env.SMTP_PASS;

  if (!smtpPass) {
    return res.status(501).json({ error: 'SMTP_PASS not configured' });
  }

  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp.dondominio.com',
      port: 587,
      secure: false,
      auth: { user: smtpUser, pass: smtpPass }
    });

    await transporter.sendMail({
      from: `"CustodiApp" <${smtpUser}>`,
      to,
      subject,
      text,
      html
    });

    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Error sending email' });
  }
}
