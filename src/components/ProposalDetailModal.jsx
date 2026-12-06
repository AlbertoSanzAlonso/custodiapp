import React from 'react';

const FIELD_LABELS = {
  parent1Name: 'Progenitor 1',
  parent2Name: 'Progenitor 2',
  childName: 'Nombre del menor',
  monthlySupport: 'Manutención mensual (€)',
  anchorSaturday: 'Sábado de referencia',
  anchorOwner: 'Turno fin de semana ref.',
  weekendPickup: 'Recogida fin de semana',
  weekendDropoff: 'Entrega fin de semana',
  evenYearFirst: '1.er turno vacaciones (años pares)',
  weekdaySchedule: 'Reparto semanal',
  weekdayHours: 'Horarios semanales',
  vacations: 'Vacaciones',
  holidays: 'Festivos'
};

export default function ProposalDetailModal({
  item,
  settings,
  currentUser,
  onApproveSettings,
  onEditSettings,
  onCancelSettings,
  onApproveChange,
  onRejectChange,
  onConfirmPayment,
  onDeletePayment,
  onClose
}) {
  if (!item) return null;

  return (
    <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content">
        <div className="modal-header">
          <h3>
            {item.type === 'settings' && '⚙️ Detalle de propuesta de condiciones'}
            {item.type === 'change' && '📅 Detalle de cambio de día'}
            {item.type === 'payment' && '💶 Detalle de pago pendiente'}
          </h3>
          <button className="btn-close" aria-label="Cerrar" onClick={onClose}>&times;</button>
        </div>

        {item.type === 'settings' && (() => {
          const ps = item.data;
          const proposer = ps.proposedBy === 'me' ? settings.parent1Name : settings.parent2Name;
          const DAY_NAMES = { 1: 'Lunes', 2: 'Martes', 3: 'Miércoles', 4: 'Jueves', 5: 'Viernes' };
          const ownerLabel = (v) => (v === 'me' ? settings.parent1Name : v === 'mom' ? settings.parent2Name : v === 'shared' ? 'Compartido' : v === 'weekend' ? 'Según fin de semana' : String(v ?? '—'));
          const diffs = Object.keys(FIELD_LABELS).reduce((acc, key) => {
            const prevVal = settings?.[key];
            const nextVal = ps.settings?.[key];
            if (JSON.stringify(prevVal) !== JSON.stringify(nextVal)) {
              if (key === 'weekdaySchedule' || key === 'weekdayHours') {
                Object.keys(DAY_NAMES).forEach((dKey) => {
                  const pDay = prevVal?.[dKey];
                  const nDay = nextVal?.[dKey];
                  if (pDay !== nDay) {
                    const fmtDay = (v) => (key === 'weekdaySchedule' ? ownerLabel(v) : (v || 'Sin definir'));
                    acc.push({
                      key: `${key}_${dKey}`,
                      label: `${FIELD_LABELS[key]} (${DAY_NAMES[dKey]})`,
                      from: fmtDay(pDay),
                      to: fmtDay(nDay)
                    });
                  }
                });
              } else {
                const fmt = (v) => (typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '—'));
                acc.push({ key, label: FIELD_LABELS[key], from: fmt(prevVal), to: fmt(nextVal) });
              }
            }
            return acc;
          }, []);

          return (
            <div>
              <p style={{ marginBottom: '10px' }}>
                Propuesto por <strong>{proposer}</strong>
              </p>
              <p className="change-request-meta" style={{ marginBottom: '12px' }}>
                {settings.parent1Name}: {ps.approvals?.me ? '✅' : '⏳'} · {settings.parent2Name}: {ps.approvals?.mom ? '✅' : '⏳'}
              </p>
              {diffs.length > 0 ? (
                <div className="addons-box" style={{ marginBottom: '16px' }}>
                  <strong style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Campos modificados:</strong>
                  <ul style={{ margin: '6px 0 0', paddingLeft: '18px', fontSize: '0.88rem' }}>
                    {diffs.map((d) => (
                      <li key={d.key} style={{ marginBottom: '4px' }}>
                        <strong>{d.label}:</strong> {d.from} → <strong>{d.to}</strong>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
                  No hay diferencias respecto a las condiciones actuales.
                </p>
              )}

              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={onClose}>Cerrar</button>
                {ps.proposedBy === currentUser ? (
                  <>
                    <button type="button" className="btn btn-secondary" onClick={onEditSettings}>
                      Modificar
                    </button>
                    <button type="button" className="btn btn-danger" onClick={onCancelSettings}>
                      Cancelar propuesta
                    </button>
                  </>
                ) : (
                  <>
                    <button type="button" className="btn btn-secondary" onClick={onEditSettings}>
                      Contrapropuesta
                    </button>
                    {!ps.approvals?.[currentUser] && (
                      <button type="button" className="btn btn-primary" onClick={onApproveSettings}>
                        Aceptar propuesta
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          );
        })()}

        {item.type === 'change' && (() => {
          const req = item.data;
          const [y, m, d] = req.dateKey.split('-');
          const targetLabel = req.targetCustody === 'me' ? settings.parent1Name : req.targetCustody === 'mom' ? settings.parent2Name : req.targetCustody === 'shared' ? 'Compartido' : 'Sin asignar';
          const proposerLabel = req.proposedBy === 'me' ? settings.parent1Name : settings.parent2Name;
          const userAlreadyApproved = Boolean(req.approvals?.[currentUser]);

          const yearNum = Number(y);
          const monthNum = Number(m) - 1;
          const daysInMonth = new Date(yearNum, monthNum + 1, 0).getDate();
          const firstDay = (new Date(yearNum, monthNum, 1).getDay() + 6) % 7;
          const cells = Array.from({ length: firstDay }, () => null).concat(
            Array.from({ length: daysInMonth }, (_, i) => i + 1)
          );

          return (
            <div>
              <p style={{ marginBottom: '8px' }}>
                <strong>{proposerLabel}</strong> propone pasar el <strong>{`${d}/${m}/${y}`}</strong> a <strong>{targetLabel}</strong>
                {req.compensationType === 'swap' && req.exchangeDate
                  ? ` (a cambio del ${req.exchangeDate.split('-').reverse().join('/')})`
                  : ' (queda a devolver)'}
              </p>
              {req.reason && (
                <p style={{ fontSize: '0.88rem', marginBottom: '10px' }}>
                  <strong>Motivo:</strong> {req.reason}
                </p>
              )}
              <div style={{ margin: '10px 0 16px', maxWidth: '260px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px', padding: '8px' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 600, color: '#475569', marginBottom: '6px', display: 'flex', justifyContent: 'space-between' }}>
                  <span>{`${m}/${y}`}</span>
                  <span style={{ fontWeight: 400 }}>
                    <span style={{ color: '#2563eb' }}>● Pedido</span>
                    {req.compensationType === 'swap' && req.exchangeDate ? <span style={{ color: '#059669', marginLeft: '6px' }}>● Cambio</span> : null}
                  </span>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '3px', textAlign: 'center', fontSize: '0.72rem' }}>
                  {['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((wd) => (
                    <span key={wd} style={{ color: '#94a3b8', fontWeight: 600 }}>{wd}</span>
                  ))}
                  {cells.map((dayNum, idx) => {
                    if (!dayNum) return <span key={`e-${idx}`} />;
                    const cellKey = `${y}-${m}-${String(dayNum).padStart(2, '0')}`;
                    const isRequested = cellKey === req.dateKey;
                    const isExchange = req.compensationType === 'swap' && cellKey === req.exchangeDate;
                    return (
                      <span
                        key={cellKey}
                        style={{
                          padding: '3px 0',
                          borderRadius: '4px',
                          fontWeight: isRequested || isExchange ? 700 : 400,
                          background: isRequested ? '#2563eb' : isExchange ? '#10b981' : 'transparent',
                          color: isRequested || isExchange ? '#fff' : '#334155'
                        }}
                      >
                        {dayNum}
                      </span>
                    );
                  })}
                </div>
              </div>
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={onClose}>Cerrar</button>
                <button type="button" className="btn btn-danger" onClick={() => { onRejectChange(req.id); onClose(); }}>
                  Rechazar
                </button>
                {!userAlreadyApproved && (
                  <button type="button" className="btn btn-primary" onClick={() => { onApproveChange(req.id); onClose(); }}>
                    Validar
                  </button>
                )}
              </div>
            </div>
          );
        })()}

        {item.type === 'payment' && (() => {
          const p = item.data;
          const creatorLabel = p.createdBy === 'me' ? settings.parent1Name : settings.parent2Name;
          return (
            <div>
              <p style={{ marginBottom: '8px' }}>
                <strong>{p.concept}</strong> — <strong>{Number(p.amount).toFixed(2)} €</strong>
              </p>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
                Fecha: {p.date.split('-').reverse().join('/')} · Registrado por {creatorLabel}
              </p>
              {p.note && (
                <p style={{ fontSize: '0.88rem', marginBottom: '16px' }}>
                  <strong>Nota:</strong> {p.note}
                </p>
              )}
              <div className="modal-actions">
                <button type="button" className="btn btn-secondary" onClick={onClose}>Cerrar</button>
                <button type="button" className="btn btn-danger" onClick={() => { onDeletePayment(p.id); onClose(); }}>
                  Eliminar
                </button>
                <button type="button" className="btn btn-primary" onClick={() => { onConfirmPayment(p.id); onClose(); }}>
                  Confirmar recepción
                </button>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
