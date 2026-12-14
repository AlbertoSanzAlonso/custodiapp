import { getSql } from './_lib/db.js';
import { requireAuth, getUserMembership } from './_lib/auth.js';

export default async function handler(req, res) {
  try {
    const authUser = requireAuth(req, res);
    if (!authUser) return;

    const sql = getSql();
    const membership = await getUserMembership(sql, authUser.id);
    if (!membership) {
      return res.status(403).json({ error: 'No perteneces a ninguna familia' });
    }

    const fid = membership.family_id;

    if (req.method === 'GET') {
      const [daysRows, reqsRows, payRows, famRows] = await Promise.all([
        sql`select date_key, custody, note, photo from custody_days where family_id = ${fid}`,
        sql`select * from change_requests where family_id = ${fid} order by created_at desc`,
        sql`select * from payments where family_id = ${fid} order by date desc`,
        sql`select settings, pending_settings from families where id = ${fid} limit 1`
      ]);

      return res.status(200).json({
        days: daysRows,
        changeRequests: reqsRows,
        payments: payRows,
        settings: famRows[0]?.settings || null,
        pendingSettings: famRows[0]?.pending_settings || null
      });
    }

    const resource = req.body?.resource || req.query?.resource;

    if (req.method === 'POST') {
      if (resource === 'day') {
        const { dateKey, custody, note, photo } = req.body;
        await sql`
          insert into custody_days (family_id, date_key, custody, note, photo, updated_at)
          values (${fid}, ${dateKey}, ${custody || null}, ${note || null}, ${photo || null}, now())
          on conflict (family_id, date_key) do update
            set custody = excluded.custody,
                note = excluded.note,
                photo = excluded.photo,
                updated_at = now()
        `;
        return res.status(200).json({ ok: true });
      }

      if (resource === 'change_request') {
        const r = req.body;
        await sql`
          insert into change_requests (
            id, family_id, date_key, target_custody, compensation_type,
            exchange_date, reason, proposed_by, approved_me, approved_mom, created_at
          )
          values (
            ${r.id}, ${fid}, ${r.dateKey}, ${r.targetCustody || null}, ${r.compensationType || 'owed'},
            ${r.exchangeDate || null}, ${r.reason || ''}, ${r.proposedBy},
            ${Boolean(r.approvals?.me)}, ${Boolean(r.approvals?.mom)}, ${r.createdAt || new Date().toISOString()}
          )
        `;
        return res.status(201).json({ ok: true });
      }

      if (resource === 'payment') {
        const p = req.body;
        await sql`
          insert into payments (
            id, family_id, date, amount, concept, status, note, created_by, confirmed_by_receiver
          )
          values (
            ${p.id}, ${fid}, ${p.date}, ${p.amount}, ${p.concept}, ${p.status},
            ${p.note || ''}, ${p.createdBy || membership.role}, ${Boolean(p.confirmedByReceiver)}
          )
        `;
        return res.status(201).json({ ok: true });
      }

      return res.status(400).json({ error: 'Recurso no válido' });
    }

    if (req.method === 'PATCH') {
      if (resource === 'change_request') {
        const { id, approvedMe, approvedMom } = req.body;
        await sql`
          update change_requests
          set approved_me = ${Boolean(approvedMe)},
              approved_mom = ${Boolean(approvedMom)}
          where id = ${id} and family_id = ${fid}
        `;
        return res.status(200).json({ ok: true });
      }

      if (resource === 'payment') {
        const { id, status, confirmedByReceiver } = req.body;
        if (status !== undefined) {
          await sql`
            update payments
            set status = ${status}
            where id = ${id} and family_id = ${fid}
          `;
        }
        if (confirmedByReceiver !== undefined) {
          await sql`
            update payments
            set confirmed_by_receiver = ${Boolean(confirmedByReceiver)}
            where id = ${id} and family_id = ${fid}
          `;
        }
        return res.status(200).json({ ok: true });
      }

      return res.status(400).json({ error: 'Recurso no válido' });
    }

    if (req.method === 'DELETE') {
      const id = req.query?.id || req.body?.id;
      if (!id) return res.status(400).json({ error: 'Falta id' });

      if (resource === 'change_request') {
        await sql`delete from change_requests where id = ${id} and family_id = ${fid}`;
        return res.status(200).json({ ok: true });
      }

      if (resource === 'payment') {
        await sql`delete from payments where id = ${id} and family_id = ${fid}`;
        return res.status(200).json({ ok: true });
      }

      return res.status(400).json({ error: 'Recurso no válido' });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('Error en /api/data:', err);
    return res.status(500).json({ error: err.message || 'Error interno del servidor' });
  }
}
