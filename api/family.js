import crypto from 'node:crypto';
import { getSql } from './_lib/db.js';
import { requireAuth, getUserMembership } from './_lib/auth.js';

export default async function handler(req, res) {
  try {
    const authUser = requireAuth(req, res);
    if (!authUser) return;

    const sql = getSql();

    if (req.method === 'GET') {
      const inviteToken = req.query?.invite ? String(req.query.invite).trim() : '';

      if (inviteToken) {
        const invRows = await sql`
          select id, family_id, role
          from family_invitations
          where token = ${inviteToken} and status = 'pending'
          limit 1
        `;
        const inv = invRows[0];
        if (inv) {
          await sql`
            insert into family_members (family_id, user_id, role, display_name, email)
            values (${inv.family_id}, ${authUser.id}, ${inv.role}, ${authUser.displayName}, ${authUser.email})
            on conflict (family_id, user_id) do update
              set role = excluded.role,
                  display_name = excluded.display_name,
                  email = excluded.email
          `;
          await sql`update family_invitations set status = 'accepted' where id = ${inv.id}`;
        }
      }

      const membership = await getUserMembership(sql, authUser.id);
      if (!membership) {
        return res.status(200).json({
          membership: null,
          memberCount: 0,
          partnerEmail: null,
          pendingInvitation: null
        });
      }

      const members = await sql`
        select user_id, role, display_name, email
        from family_members
        where family_id = ${membership.family_id}
      `;

      const partner = members.find((m) => m.user_id !== authUser.id) || null;
      const pendingInvRows = await sql`
        select id, invited_email, token, created_at
        from family_invitations
        where family_id = ${membership.family_id} and status = 'pending'
        order by created_at desc
        limit 1
      `;

      return res.status(200).json({
        membership,
        memberCount: members.length,
        partnerEmail: partner?.email || null,
        partnerName: partner?.display_name || null,
        pendingInvitation: pendingInvRows[0] || null
      });
    }

    if (req.method === 'POST') {
      const { action } = req.body || {};

      if (action === 'create') {
        const name = String(req.body?.name || '').trim() || 'Mi Familia';
        const role = req.body?.role === 'mom' ? 'mom' : 'me';

        const famRows = await sql`
          insert into families (name, created_by)
          values (${name}, ${authUser.id})
          returning id, name
        `;
        const fam = famRows[0];

        const memberRows = await sql`
          insert into family_members (family_id, user_id, role, display_name, email)
          values (${fam.id}, ${authUser.id}, ${role}, ${authUser.displayName}, ${authUser.email})
          returning family_id, user_id, role, display_name, email
        `;

        return res.status(201).json({ membership: memberRows[0] });
      }

      if (action === 'invite') {
        const membership = await getUserMembership(sql, authUser.id);
        if (!membership) {
          return res.status(403).json({ error: 'No perteneces a ninguna familia' });
        }

        const invitedEmail = String(req.body?.email || 'invitado@pendiente').trim().toLowerCase();
        const otherRole = membership.role === 'me' ? 'mom' : 'me';
        const token = crypto.randomUUID();

        await sql`
          delete from family_invitations
          where family_id = ${membership.family_id} and status = 'pending'
        `;

        const inserted = await sql`
          insert into family_invitations (family_id, invited_email, role, token, created_by)
          values (${membership.family_id}, ${invitedEmail}, ${otherRole}, ${token}, ${authUser.id})
          returning id, invited_email, role, token, status, created_at
        `;

        return res.status(201).json({ invitation: inserted[0] });
      }

      return res.status(400).json({ error: 'Acción no válida' });
    }

    if (req.method === 'PATCH') {
      const membership = await getUserMembership(sql, authUser.id);
      if (!membership) {
        return res.status(403).json({ error: 'No perteneces a ninguna familia' });
      }

      const { settings, pending_settings } = req.body || {};
      if (settings !== undefined && pending_settings !== undefined) {
        await sql`
          update families
          set settings = ${JSON.stringify(settings)}::jsonb,
              pending_settings = ${pending_settings === null ? null : JSON.stringify(pending_settings)}::jsonb
          where id = ${membership.family_id}
        `;
      } else if (settings !== undefined) {
        await sql`
          update families
          set settings = ${JSON.stringify(settings)}::jsonb
          where id = ${membership.family_id}
        `;
      } else if (pending_settings !== undefined) {
        await sql`
          update families
          set pending_settings = ${pending_settings === null ? null : JSON.stringify(pending_settings)}::jsonb
          where id = ${membership.family_id}
        `;
      }

      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Error en /api/family:', err);
    return res.status(500).json({ error: err.message || 'Error interno del servidor' });
  }
}
