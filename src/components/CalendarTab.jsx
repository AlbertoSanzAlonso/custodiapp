import { useState } from 'react';
import NoteModal from './NoteModal.jsx';

const MONTHS_ES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
];

const CUSTODY_LABELS = {
  me: 'Alberto',
  mom: 'Anabel',
  shared: 'Compartido'
};

function formatDateKey(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

// Fin de semana de referencia: 5 y 6 de diciembre de 2026 -> Alberto ('me')
const ANCHOR_SATURDAY_UTC = Date.UTC(2026, 11, 5);
const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

function getEasterSundayUtc(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31) - 1;
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return Date.UTC(year, month, day);
}

const FIXED_SPAIN_HOLIDAYS = new Set([
  '01-01', // Año Nuevo
  '01-06', // Epifanía / Reyes
  '05-01', // Fiesta del Trabajo
  '08-15', // Asunción de la Virgen
  '10-12', // Fiesta Nacional de España
  '11-01', // Todos los Santos
  '12-06', // Día de la Constitución
  '12-08', // Inmaculada Concepción
  '12-25'  // Navidad
]);

export function isSpainHolidayUtc(dateUtc) {
  const dt = new Date(dateUtc);
  const year = dt.getUTCFullYear();
  const mmdd = `${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
  if (FIXED_SPAIN_HOLIDAYS.has(mmdd)) return true;

  const easterUtc = getEasterSundayUtc(year);
  const goodFridayUtc = easterUtc - 2 * 24 * 60 * 60 * 1000;
  const holyThursdayUtc = easterUtc - 3 * 24 * 60 * 60 * 1000;
  return dateUtc === goodFridayUtc || dateUtc === holyThursdayUtc;
}

function getWeekendOwnerBySaturdayUtc(saturdayUtc) {
  const weeksDiff = Math.round((saturdayUtc - ANCHOR_SATURDAY_UTC) / MS_PER_WEEK);
  return Math.abs(weeksDiff % 2) === 0 ? 'me' : 'mom';
}

export function getVacationInfo(year, month, day) {
  const dateUtc = Date.UTC(year, month, day);
  const ONE_DAY = 24 * 60 * 60 * 1000;
  // En 2026 (año par): Alberto = 'me', Anabel = 'mom'. En años impares se alterna.
  const isEvenYear = year % 2 === 0;
  const firstTurn = isEvenYear ? 'me' : 'mom';
  const secondTurn = isEvenYear ? 'mom' : 'me';

  // Semana Santa: desde el sábado anterior al Domingo de Ramos (easter - 8d) hasta Miércoles Santo (easter - 4d) -> firstTurn
  // Desde Jueves Santo (easter - 3d) hasta Lunes de Pascua (easter + 1d) -> secondTurn
  const easterUtc = getEasterSundayUtc(year);
  if (dateUtc >= easterUtc - 8 * ONE_DAY && dateUtc <= easterUtc - 4 * ONE_DAY) {
    return { owner: firstTurn, label: 'Vacaciones' };
  }
  if (dateUtc >= easterUtc - 3 * ONE_DAY && dateUtc <= easterUtc + 1 * ONE_DAY) {
    return { owner: secondTurn, label: 'Vacaciones' };
  }

  // Navidad: 23-31 dic -> firstTurn; 1-7 ene -> secondTurn (según el año de inicio de las navidades)
  if (month === 11 && day >= 23) {
    return { owner: firstTurn, label: 'Vacaciones' };
  }
  if (month === 0 && day <= 7) {
    const prevYearEven = (year - 1) % 2 === 0;
    return { owner: prevYearEven ? 'mom' : 'me', label: 'Vacaciones' };
  }

  // Verano:
  // Salida del cole (23 jun) - 30 jun -> firstTurn
  if (month === 5 && day >= 23) {
    return { owner: firstTurn, label: 'Vacaciones' };
  }
  // Julio: 1-15 -> firstTurn, 16-31 -> secondTurn
  if (month === 6) {
    return { owner: day <= 15 ? firstTurn : secondTurn, label: 'Vacaciones' };
  }
  // Agosto: 1-15 -> firstTurn, 16-31 -> secondTurn
  if (month === 7) {
    return { owner: day <= 15 ? firstTurn : secondTurn, label: 'Vacaciones' };
  }
  // Septiembre: 1-7 (hasta entrada al cole) -> secondTurn
  if (month === 8 && day <= 7) {
    return { owner: secondTurn, label: 'Vacaciones' };
  }

  return null;
}

export function getAlternatingWeekendCustody(year, month, day) {
  // Las vacaciones tienen prioridad sobre el reparto semanal normal
  const vacation = getVacationInfo(year, month, day);
  if (vacation) return vacation.owner;

  const dateUtc = Date.UTC(year, month, day);
  const dayOfWeek = new Date(dateUtc).getUTCDay(); // 0=Dom, 1=Lun, 2=Mar, 3=Mié, 4=Jue, 5=Vie, 6=Sáb
  const ONE_DAY = 24 * 60 * 60 * 1000;

  // Viernes (5), Sábado (6) y Domingo (0): según a quién le toque ese fin de semana
  if (dayOfWeek === 5 || dayOfWeek === 6 || dayOfWeek === 0) {
    const offsetDays = dayOfWeek === 5 ? 1 : dayOfWeek === 0 ? -1 : 0;
    return getWeekendOwnerBySaturdayUtc(dateUtc + offsetDays * ONE_DAY);
  }

  // Si es festivo en España, comprobar si es consecutivo previo o posterior a un fin de semana
  if (isSpainHolidayUtc(dateUtc)) {
    let fwd = dateUtc + ONE_DAY;
    while (isSpainHolidayUtc(fwd)) {
      const fwdDow = new Date(fwd).getUTCDay();
      if (fwdDow === 5) return getWeekendOwnerBySaturdayUtc(fwd + ONE_DAY);
      if (fwdDow === 6) return getWeekendOwnerBySaturdayUtc(fwd);
      fwd += ONE_DAY;
    }
    if (new Date(fwd).getUTCDay() === 5) return getWeekendOwnerBySaturdayUtc(fwd + ONE_DAY);
    if (new Date(fwd).getUTCDay() === 6) return getWeekendOwnerBySaturdayUtc(fwd);

    let bwd = dateUtc - ONE_DAY;
    while (isSpainHolidayUtc(bwd)) {
      const bwdDow = new Date(bwd).getUTCDay();
      if (bwdDow === 0) return getWeekendOwnerBySaturdayUtc(bwd - ONE_DAY);
      if (bwdDow === 6) return getWeekendOwnerBySaturdayUtc(bwd);
      bwd -= ONE_DAY;
    }
    if (new Date(bwd).getUTCDay() === 0) return getWeekendOwnerBySaturdayUtc(bwd - ONE_DAY);
    if (new Date(bwd).getUTCDay() === 6) return getWeekendOwnerBySaturdayUtc(bwd);
  }

  if (dayOfWeek === 1 || dayOfWeek === 3) return 'mom'; // Lunes y Miércoles: Anabel
  if (dayOfWeek === 2 || dayOfWeek === 4) return 'me';  // Martes y Jueves: Alberto
  return null;
}

export default function CalendarTab({
  days,
  onUpdateDay,
  currentUser = 'me',
  changeRequests = [],
  onProposeChange,
  onApproveChange,
  onRejectChange
}) {
  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [activeBrush, setActiveBrush] = useState('cycle');
  const [proposeMode, setProposeMode] = useState(true);
  const [editingNoteDate, setEditingNoteDate] = useState(null);

  const todayKey = formatDateKey(today.getFullYear(), today.getMonth(), today.getDate());
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
  let startDay = firstDayOfMonth.getDay() - 1;
  if (startDay < 0) startDay = 6;

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  // Estadísticas del mes
  let monthMe = 0, monthMom = 0, monthShared = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const key = formatDateKey(viewYear, viewMonth, d);
    const vacation = getVacationInfo(viewYear, viewMonth, d);
    const c = vacation ? vacation.owner : (days[key]?.custody ?? getAlternatingWeekendCustody(viewYear, viewMonth, d));
    if (c === 'me') monthMe++;
    else if (c === 'mom') monthMom++;
    else if (c === 'shared') monthShared++;
  }
  const totalAssigned = monthMe + monthMom + monthShared;
  const mePct = totalAssigned ? Math.round(((monthMe + monthShared * 0.5) / totalAssigned) * 100) : 0;
  const momPct = totalAssigned ? Math.round(((monthMom + monthShared * 0.5) / totalAssigned) * 100) : 0;

  // Estadísticas anuales
  let yearMe = 0, yearMom = 0, yearShared = 0;
  const yearPrefix = `${viewYear}-`;
  for (const [key, val] of Object.entries(days)) {
    if (key.startsWith(yearPrefix)) {
      if (val.custody === 'me') yearMe++;
      else if (val.custody === 'mom') yearMom++;
      else if (val.custody === 'shared') yearShared++;
    }
  }
  const yearTotal = yearMe + yearMom + yearShared;
  const yearMePct = yearTotal ? Math.round(((yearMe + yearShared * 0.5) / yearTotal) * 100) : 0;

  const handleDayClick = (dateKey) => {
    const existing = days[dateKey] || {};
    let nextCustody = existing.custody || null;

    if (activeBrush === 'cycle') {
      const order = [null, 'me', 'mom', 'shared'];
      nextCustody = order[(order.indexOf(nextCustody) + 1) % order.length];
    } else if (activeBrush === 'none') {
      nextCustody = null;
    } else {
      nextCustody = activeBrush;
    }

    if (proposeMode && onProposeChange) {
      onProposeChange(dateKey, nextCustody);
    } else {
      onUpdateDay(dateKey, nextCustody, existing.note);
    }
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const barTotal = totalAssigned || 1;

  return (
    <main>
      <section className="stats-grid">
        <div className="stat-card stat-me">
          <span className="stat-label">Alberto (Mes)</span>
          <span className="stat-value">{monthMe}</span>
          <span className="stat-sub">{mePct}% del mes</span>
        </div>
        <div className="stat-card stat-mom">
          <span className="stat-label">Anabel (Mes)</span>
          <span className="stat-value">{monthMom}</span>
          <span className="stat-sub">{momPct}% del mes</span>
        </div>
        <div className="stat-card stat-shared">
          <span className="stat-label">Compartidos (Mes)</span>
          <span className="stat-value">{monthShared}</span>
          <span className="stat-sub">Días de intercambio</span>
        </div>
        <div className="stat-card stat-year">
          <span className="stat-label">Resumen {viewYear}</span>
          <span className="stat-value">{yearMe} / {yearMom}</span>
          <span className="stat-sub">
            {yearTotal ? `${yearMePct}% Alberto (${yearShared} comp.)` : 'Sin días registrados'}
          </span>
        </div>
      </section>

      <div className="custody-bar-container" title="Distribución del mes">
        <div className="custody-bar">
          <div className="bar-segment bar-me" style={{ width: `${(monthMe / barTotal) * 100}%` }} />
          <div className="bar-segment bar-shared" style={{ width: `${(monthShared / barTotal) * 100}%` }} />
          <div className="bar-segment bar-mom" style={{ width: `${(monthMom / barTotal) * 100}%` }} />
        </div>
      </div>

      <section className="calendar-toolbar">
        <div className="month-nav">
          <button className="btn btn-icon" onClick={handlePrevMonth} aria-label="Mes anterior">&larr;</button>
          <h2>{MONTHS_ES[viewMonth]} {viewYear}</h2>
          <button className="btn btn-icon" onClick={handleNextMonth} aria-label="Mes siguiente">&rarr;</button>
          <button
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setViewYear(today.getFullYear());
              setViewMonth(today.getMonth());
            }}
          >
            Hoy
          </button>
          <button
            className="btn btn-secondary btn-sm"
            title="Rellenar los fines de semana de este mes alternando Alberto y Anabel (5-6 dic 2026: Alberto)"
            onClick={() => {
              for (let d = 1; d <= daysInMonth; d++) {
                const wc = getAlternatingWeekendCustody(viewYear, viewMonth, d);
                if (wc) {
                  const key = formatDateKey(viewYear, viewMonth, d);
                  onUpdateDay(key, wc, days[key]?.note || null);
                }
              }
            }}
          >
            Fines de semana alternos
          </button>
          <button
            className={`btn btn-sm ${proposeMode ? 'btn-primary' : 'btn-secondary'}`}
            title="Cuando está activo, los cambios requieren validación de Alberto y Anabel"
            onClick={() => setProposeMode((p) => !p)}
          >
            {proposeMode ? '🔒 Cambio con validación' : '✏️ Cambio directo'}
          </button>
        </div>

        <div className="brush-selector" role="group" aria-label="Modo de asignación">
          <span className="brush-title">Asignar:</span>
          {[
            { id: 'cycle', label: 'Rotar' },
            { id: 'me', label: 'Alberto', dot: 'dot-me' },
            { id: 'mom', label: 'Anabel', dot: 'dot-mom' },
            { id: 'shared', label: 'Compartido', dot: 'dot-shared' },
            { id: 'none', label: 'Borrar' }
          ].map((b) => (
            <button
              key={b.id}
              className={`brush-btn ${activeBrush === b.id ? 'active' : ''}`}
              onClick={() => setActiveBrush(b.id)}
            >
              {b.dot && <span className={`dot ${b.dot}`} />}
              {b.label}
            </button>
          ))}
        </div>
      </section>

      {changeRequests.length > 0 && (
        <section className="change-requests-card">
          <h3>Solicitudes de cambio pendientes ({changeRequests.length})</h3>
          <div className="change-requests-list">
            {changeRequests.map((req) => {
              const targetLabel = req.targetCustody ? CUSTODY_LABELS[req.targetCustody] : 'Sin asignar';
              const proposerLabel = req.proposedBy === 'me' ? 'Alberto' : 'Anabel';
              const userAlreadyApproved = Boolean(req.approvals?.[currentUser]);
              const [y, m, d] = req.dateKey.split('-');

              return (
                <div key={req.id} className="change-request-item">
                  <div className="change-request-info">
                    <strong>{`${d}/${m}/${y}`}</strong> → Cambiar a <strong>{targetLabel}</strong>
                    <span className="change-request-meta">
                      Propuesto por {proposerLabel} · Alberto: {req.approvals?.me ? '✅' : '⏳'} · Anabel: {req.approvals?.mom ? '✅' : '⏳'}
                    </span>
                  </div>
                  <div className="change-request-actions">
                    {!userAlreadyApproved && (
                      <button className="btn btn-primary btn-sm" onClick={() => onApproveChange(req.id)}>
                        Validar
                      </button>
                    )}
                    <button className="btn btn-danger btn-sm" onClick={() => onRejectChange(req.id)}>
                      Rechazar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="calendar-wrapper">
        <div className="calendar-weekdays">
          <div>Lun</div><div>Mar</div><div>Mié</div><div>Jue</div><div>Vie</div><div>Sáb</div><div>Dom</div>
        </div>
        <div className="calendar-grid">
          {Array.from({ length: startDay }).map((_, idx) => (
            <div key={`empty-${idx}`} className="day-cell empty" />
          ))}

          {Array.from({ length: daysInMonth }).map((_, idx) => {
            const day = idx + 1;
            const dateKey = formatDateKey(viewYear, viewMonth, day);
            const dayData = days[dateKey] || {};
            const dateUtc = Date.UTC(viewYear, viewMonth, day);
            const isHoliday = isSpainHolidayUtc(dateUtc);
            const vacation = getVacationInfo(viewYear, viewMonth, day);
            const custody = vacation ? vacation.owner : (dayData.custody ?? getAlternatingWeekendCustody(viewYear, viewMonth, day));
            const note = dayData.note || '';
            const dow = new Date(dateUtc).getUTCDay();
            const isSchoolDay = dow >= 1 && dow <= 5 && !isHoliday && !vacation;

            return (
              <div
                key={dateKey}
                className={`day-cell ${dateKey === todayKey ? 'today' : ''} ${custody ? `state-${custody}` : ''} ${isHoliday ? 'is-holiday' : ''} ${isSchoolDay ? 'is-school' : ''}`}
                onClick={() => handleDayClick(dateKey)}
              >
                <div className="day-main">
                  <div className="day-header">
                    <span className="day-number">{day}</span>
                    <button
                      className={`note-btn ${note ? 'has-note' : ''}`}
                      title={note ? `Nota: ${note}` : 'Añadir nota'}
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingNoteDate(dateKey);
                      }}
                    >
                      {note ? '📝' : '＋'}
                    </button>
                  </div>
                  <div className="day-badges">
                    {custody && <span className="day-badge">{CUSTODY_LABELS[custody]}</span>}
                    {isHoliday && <span className="holiday-tag">Festivo</span>}
                    {vacation && !isHoliday && <span className="vacation-tag">Vacaciones</span>}
                  </div>
                  {note && <div className="day-note-preview">{note}</div>}
                </div>
                {isSchoolDay && <div className="school-half">Cole</div>}
              </div>
            );
          })}
        </div>
      </section>

      <p className="calendar-hint">
        Consejo: Haz clic en cualquier día para marcarlo. Pulsa el icono de nota en un día para añadir detalles (ej. recogida, médico, vacaciones).
      </p>

      <NoteModal
        dateKey={editingNoteDate}
        initialNote={editingNoteDate ? days[editingNoteDate]?.note : ''}
        onSave={(key, text) => {
          onUpdateDay(key, days[key]?.custody || null, text || null);
          setEditingNoteDate(null);
        }}
        onDelete={(key) => {
          onUpdateDay(key, days[key]?.custody || null, null);
          setEditingNoteDate(null);
        }}
        onClose={() => setEditingNoteDate(null)}
      />
    </main>
  );
}
