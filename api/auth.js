import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { getSql } from './_lib/db.js';
import { hashPassword, verifyPassword, signToken, requireAuth } from './_lib/auth.js';

export default async function handler(req, res) {
  try {
    const sql = getSql();

    if (req.method === 'GET') {
      const authUser = requireAuth(req, res);
      if (!authUser) return;
      const rows = await sql`
        select id, email, display_name
        from users
        where id = ${authUser.id}
        limit 1
      `;
      if (!rows[0]) {
        return res.status(401).json({ error: 'Usuario no encontrado' });
      }
      return res.status(200).json({ user: rows[0] });
    }

    if (req.method !== 'POST') {
      return res.status(405).json({ error: 'Method not allowed' });
    }

    const { action } = req.body || {};

    if (action === 'register') {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');
      const displayName = String(req.body?.displayName || '').trim() || email.split('@')[0];

      if (!email || !email.includes('@')) {
        return res.status(400).json({ error: 'Introduce un email válido.' });
      }
      if (password.length < 6) {
        return res.status(400).json({ error: 'La contraseña debe tener al menos 6 caracteres.' });
      }

      const existing = await sql`select id from users where email = ${email} limit 1`;
      if (existing[0]) {
        return res.status(409).json({ error: 'Ya existe una cuenta registrada con ese email.' });
      }

      const passwordHash = hashPassword(password);
      const inserted = await sql`
        insert into users (email, password_hash, display_name)
        values (${email}, ${passwordHash}, ${displayName})
        returning id, email, display_name
      `;
      const user = inserted[0];
      const token = signToken({ sub: user.id, email: user.email, displayName: user.display_name });
      return res.status(201).json({ token, user });
    }

    if (action === 'login') {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const password = String(req.body?.password || '');

      if (!email || !password) {
        return res.status(400).json({ error: 'Introduce email y contraseña.' });
      }

      const rows = await sql`
        select id, email, display_name, password_hash
        from users
        where email = ${email}
        limit 1
      `;
      const user = rows[0];
      if (!user || !verifyPassword(password, user.password_hash)) {
        return res.status(401).json({ error: 'Email o contraseña incorrectos.' });
      }

      const token = signToken({ sub: user.id, email: user.email, displayName: user.display_name });
      return res.status(200).json({
        token,
        user: { id: user.id, email: user.email, display_name: user.display_name }
      });
    }

    if (action === 'reset-request') {
      const email = String(req.body?.email || '').trim().toLowerCase();
      const origin = String(req.body?.origin || '').trim() || 'https://www.custodiapp.online';
      if (!email) {
        return res.status(400).json({ error: 'Introduce tu email.' });
      }

      const smtpUser = process.env.SMTP_USER || 'hola@custodiapp.online';
      const smtpPass = process.env.SMTP_PASS;
      if (!smtpPass) {
        return res.status(501).json({ error: 'El envío de correos de recuperación no está configurado (SMTP_PASS).' });
      }

      const rows = await sql`select id, email, display_name from users where email = ${email} limit 1`;
      if (rows[0]) {
        const token = crypto.randomBytes(32).toString('hex');
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
        await sql`
          insert into password_resets (user_id, token, expires_at)
          values (${rows[0].id}, ${token}, ${expiresAt})
        `;

        const resetUrl = `${origin}?reset=${token}`;
        const transporter = nodemailer.createTransport({
          host: 'smtp.dondominio.com',
          port: 587,
          secure: false,
          auth: { user: smtpUser, pass: smtpPass }
        });

        await transporter.sendMail({
          from: `"CustodiApp" <${smtpUser}>`,
          to: rows[0].email,
          subject: 'Restablecer contraseña en CustodiApp',
          text: `Hola ${rows[0].display_name},\n\nHas solicitado restablecer tu contraseña en CustodiApp.\n\nAbre este enlace para elegir una nueva contraseña (válido durante 1 hora):\n${resetUrl}\n\nSi no solicitaste este cambio, puedes ignorar este correo.`,
          html: `<p>Hola ${rows[0].display_name},</p><p>Has solicitado restablecer tu contraseña en <strong>CustodiApp</strong>.</p><p><a href="${resetUrl}">Haz clic aquí para elegir una nueva contraseña</a> (enlace válido durante 1 hora).</p><p>Si no solicitaste este cambio, puedes ignorar este correo.</p>`
        });
      }

      return res.status(200).json({ ok: true });
    }

    if (action === 'reset-confirm') {
      const token = String(req.body?.token || '').trim();
      const newPassword = String(req.body?.newPassword || '');
      if (!token || newPassword.length < 6) {
        return res.status(400).json({ error: 'Token inválido o contraseña menor a 6 caracteres.' });
      }

      const rows = await sql`
        select id, user_id
        from password_resets
        where token = ${token}
          and used = false
          and expires_at > now()
        limit 1
      `;
      if (!rows[0]) {
        return res.status(400).json({ error: 'El enlace de recuperación ha caducado o ya fue utilizado.' });
      }

      const passwordHash = hashPassword(newPassword);
      await sql`update users set password_hash = ${passwordHash} where id = ${rows[0].user_id}`;
      await sql`update password_resets set used = true where id = ${rows[0].id}`;
      return res.status(200).json({ ok: true });
    }

    return res.status(400).json({ error: 'Acción no válida' });
  } catch (err) {
    console.error('Error en /api/auth:', err);
    return res.status(500).json({ error: err.message || 'Error interno del servidor' });
  }
}
