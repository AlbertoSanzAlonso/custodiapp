import { useState } from 'react';
import NoteModal from './NoteModal.jsx';
import ChangeProposalModal from './ChangeProposalModal.jsx';
import { DEFAULT_SETTINGS } from './SettingsModal.jsx';

const MONTHS_ES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'
];

function formatDateKey(year, month, day) {
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

const MS_PER_WEEK = 7 * 24 * 60 * 60 * 1000;

function getAnchorSaturdayUtc(settings = DEFAULT_SETTINGS) {
  const [y, m, d] = (settings.anchorSaturday || '2026-12-05').split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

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
  '01-01', '01-06', '05-01', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25'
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

function getWeekendOwnerBySaturdayUtc(saturdayUtc, settings = DEFAULT_SETTINGS) {
  const anchorUtc = getAnchorSaturdayUtc(settings);
  const anchorOwner = settings.anchorOwner || 'me';
  const otherOwner = anchorOwner === 'me' ? 'mom' : 'me';
  const weeksDiff = Math.round((saturdayUtc - anchorUtc) / MS_PER_WEEK);
  return Math.abs(weeksDiff % 2) === 0 ? anchorOwner : otherOwner;
}

export function getVacationInfo(year, month, day, settings = DEFAULT_SETTINGS) {
  const dateUtc = Date.UTC(year, month, day);
  const ONE_DAY = 24 * 60 * 60 * 1000;
  const evenStart = settings.vacationStart2026 || 'me';
  const oddStart = evenStart === 'me' ? 'mom' : 'me';
  const isEvenYear = year % 2 === 0;
  const firstTurn = isEvenYear ? evenStart : oddStart;
  const secondTurn = firstTurn === 'me' ? 'mom' : 'me';

  const easterUtc = getEasterSundayUtc(year);
  if (dateUtc >= easterUtc - 8 * ONE_DAY && dateUtc <= easterUtc - 4 * ONE_DAY) {
    return { owner: firstTurn, label: 'Vacaciones' };
  }
  if (dateUtc >= easterUtc - 3 * ONE_DAY && dateUtc <= easterUtc + 1 * ONE_DAY) {
    return { owner: secondTurn, label: 'Vacaciones' };
  }

  if (month === 11 && day >= 23) return { owner: firstTurn, label: 'Vacaciones' };
  if (month === 0 && day <= 7) {
    const prevFirst = (year - 1) % 2 === 0 ? evenStart : oddStart;
    return { owner: prevFirst === 'me' ? 'mom' : 'me', label: 'Vacaciones' };
  }

  if (month === 5 && day >= 23) return { owner: firstTurn, label: 'Vacaciones' };
  if (month === 6) return { owner: day <= 15 ? firstTurn : secondTurn, label: 'Vacaciones' };
  if (month === 7) return { owner: day <= 15 ? firstTurn : secondTurn, label: 'Vacaciones' };
  if (month === 8 && day <= 7) return { owner: secondTurn, label: 'Vacaciones' };

  return null;
}

export function getAlternatingWeekendCustody(year, month, day, settings = DEFAULT_SETTINGS) {
  const vacation = getVacationInfo(year, month, day, settings);
  if (vacation) return vacation.owner;

  const dateUtc = Date.UTC(year, month, day);
  const dayOfWeek = new Date(dateUtc).getUTCDay();
  const ONE_DAY = 24 * 60 * 60 * 1000;

  if (dayOfWeek === 6 || dayOfWeek === 0) {
    const offsetDays = dayOfWeek === 0 ? -1 : 0;
    return getWeekendOwnerBySaturdayUtc(dateUtc + offsetDays * ONE_DAY, settings);
  }

  if (settings.holidayFollowsWeekend && isSpainHolidayUtc(dateUtc)) {
    let fwd = dateUtc + ONE_DAY;
    while (isSpainHolidayUtc(fwd)) {
      const fwdDow = new Date(fwd).getUTCDay();
      if (fwdDow === 5 && settings.weekdaySchedule?.[5] === 'weekend') return getWeekendOwnerBySaturdayUtc(fwd + ONE_DAY, settings);
      if (fwdDow === 6) return getWeekendOwnerBySaturdayUtc(fwd, settings);
      fwd += ONE_DAY;
    }
    const fwdDow = new Date(fwd).getUTCDay();
    if (fwdDow === 5 && settings.weekdaySchedule?.[5] === 'weekend') return getWeekendOwnerBySaturdayUtc(fwd + ONE_DAY, settings);
    if (fwdDow === 6) return getWeekendOwnerBySaturdayUtc(fwd, settings);

    let bwd = dateUtc - ONE_DAY;
    while (isSpainHolidayUtc(bwd)) {
      const bwdDow = new Date(bwd).getUTCDay();
      if (bwdDow === 0) return getWeekendOwnerBySaturdayUtc(bwd - ONE_DAY, settings);
      if (bwdDow === 6) return getWeekendOwnerBySaturdayUtc(bwd, settings);
      bwd -= ONE_DAY;
    }
    const bwdDow = new Date(bwd).getUTCDay();
    if (bwdDow === 0) return getWeekendOwnerBySaturdayUtc(bwd - ONE_DAY, settings);
    if (bwdDow === 6) return getWeekendOwnerBySaturdayUtc(bwd, settings);
  }

  const rule = settings.weekdaySchedule?.[dayOfWeek];
  if (rule === 'weekend') {
    const offsetDays = dayOfWeek === 5 ? 1 : 0;
    return getWeekendOwnerBySaturdayUtc(dateUtc + offsetDays * ONE_DAY, settings);
  }
  return rule || null;
}

export default function CalendarTab({
  days,
  events = [],
  payments = [],
  onUpdateDay,
  currentUser = 'me',
  changeRequests = [],
  changeHistory = [],
  onProposeChange,
  onApproveChange,
  onRejectChange,
  onMarkReturned,
  onGoToTab,
  onOpenQuickEvent,
  onOpenQuickPayment,
  settings = DEFAULT_SETTINGS
}) {
  const CUSTODY_LABELS = {
    me: settings.parent1Name || 'Progenitor 1',
    mom: settings.parent2Name || 'Progenitor 2',
    shared: 'Compartido'
  };

  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [showBalanceModal, setShowBalanceModal] = useState(false);

  const owedEntries = changeHistory.filter((h) => h.compensationType === 'owed' && !h.returned);
  const owedToUs = owedEntries.filter((h) => h.targetCustody !== currentUser).length;
  const weOwe = owedEntries.filter((h) => h.targetCustody === currentUser).length;
  const netBalance = owedToUs - weOwe;
  const [selectedDates, setSelectedDates] = useState([]);
  const [showStatsMobile, setShowStatsMobile] = useState(false);
  const [editingNoteDate, setEditingNoteDate] = useState(null);
  const [proposingDate, setProposingDate] = useState(null);

  const todayKey = formatDateKey(today.getFullYear(), today.getMonth(), today.getDate());
  const firstDayOfMonth = new Date(viewYear, viewMonth, 1);
  let startDay = firstDayOfMonth.getDay() - 1;
  if (startDay < 0) startDay = 6;

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  // Estadísticas del mes
  let monthMe = 0, monthMom = 0, monthShared = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const key = formatDateKey(viewYear, viewMonth, d);
    const vacation = getVacationInfo(viewYear, viewMonth, d, settings);
    const c = vacation ? vacation.owner : (days[key]?.custody ?? getAlternatingWeekendCustody(viewYear, viewMonth, d, settings));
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
    setSelectedDates((prev) =>
      prev.includes(dateKey) ? prev.filter((d) => d !== dateKey) : [...prev, dateKey]
    );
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
      <button
        type="button"
        className="btn btn-secondary btn-sm mobile-stats-toggle"
        onClick={() => setShowStatsMobile((s) => !s)}
      >
        {showStatsMobile ? '▲ Ocultar resumen' : '📊 Ver resumen del mes y año'}
      </button>

      <div className="calendar-layout">
        <aside className="calendar-sidebar">
          <section className={`stats-grid ${showStatsMobile ? 'mobile-open' : ''}`}>
        <div className="stat-card stat-me">
          <span className="stat-label">{CUSTODY_LABELS.me} (Mes)</span>
          <span className="stat-value">{monthMe}</span>
          <span className="stat-sub">{mePct}% del mes</span>
        </div>
        <div className="stat-card stat-mom">
          <span className="stat-label">{CUSTODY_LABELS.mom} (Mes)</span>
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
            {yearTotal ? `${yearMePct}% ${CUSTODY_LABELS.me} (${yearShared} comp.)` : 'Sin días registrados'}
          </span>
        </div>
        <div
          className="stat-card"
          style={{ cursor: 'pointer' }}
          onClick={() => setShowBalanceModal(true)}
          title="Pulsa para ver el detalle de días pendientes"
        >
          <span className="stat-label">Balance de días</span>
          <span
            className="stat-value"
            style={{ color: netBalance > 0 ? '#10b981' : netBalance < 0 ? '#ef4444' : 'inherit' }}
          >
            {netBalance > 0 ? `+${netBalance}` : netBalance}
          </span>
          <span className="stat-sub">
            {netBalance > 0
              ? `Te deben ${netBalance} día${netBalance === 1 ? '' : 's'} · Ver`
              : netBalance < 0
                ? `Debes ${Math.abs(netBalance)} día${Math.abs(netBalance) === 1 ? '' : 's'} · Ver`
                : 'Al día · Ver detalle'}
          </span>
        </div>
      </section>
        </aside>
        <div className="calendar-main">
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
        </div>

        {selectedDates.length > 0 && (
          <div className="brush-selector" role="group" aria-label="Acciones para días seleccionados">
            <span className="brush-title">
              <strong>{selectedDates.length}</strong> {selectedDates.length === 1 ? 'día' : 'días'}:
            </span>
            <button
              className="btn btn-primary btn-sm"
              onClick={() => setProposingDate({ dateKey: selectedDates[0], dateKeys: [...selectedDates], currentCustody: days[selectedDates[0]]?.custody || null })}
            >
              Pedir cambio
            </button>
            {(onOpenQuickEvent || onGoToTab) && (
              <>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => onOpenQuickEvent ? onOpenQuickEvent(selectedDates[0]) : onGoToTab('events')}
                >
                  + Evento / Actividad
                </button>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => onOpenQuickPayment ? onOpenQuickPayment(selectedDates[0]) : onGoToTab('payments')}
                >
                  + Pago
                </button>
              </>
            )}
            <button className="btn btn-secondary btn-sm" onClick={() => setSelectedDates([])}>
              Limpiar
            </button>
          </div>
        )}
      </section>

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
            const isHoliday = dayData.dayType === 'holiday' || (!['free', 'school', 'vacation'].includes(dayData.dayType) && isSpainHolidayUtc(dateUtc));
            const vacation = dayData.dayType === 'vacation'
              ? { owner: dayData.custody || null }
              : ['free', 'school', 'holiday'].includes(dayData.dayType)
                ? null
                : getVacationInfo(viewYear, viewMonth, day, settings);
            const dow = new Date(dateUtc).getUTCDay();
            const isConsecutiveToWeekend =
              dow === 0 || dow === 1 || dow === 5 || dow === 6 ||
              (dow === 4 && isSpainHolidayUtc(dateUtc + 86400000)) ||
              (dow === 2 && isSpainHolidayUtc(dateUtc - 86400000));
            const isPendingHoliday = isHoliday && !vacation && !dayData.custody && !isConsecutiveToWeekend;
            const custody = vacation
              ? vacation.owner
              : isPendingHoliday
                ? null
                : (dayData.custody ?? getAlternatingWeekendCustody(viewYear, viewMonth, day, settings));
            const note = dayData.note || '';
            const isModified = Boolean(dayData.modified) || changeHistory.some((h) => h.dateKey === dateKey || h.exchangeDate === dateKey);
            const isSchoolDay = dayData.dayType === 'school' || (dayData.dayType !== 'free' && dow >= 1 && dow <= 5 && !isHoliday && !vacation);
            const dayEvents = events.filter((ev) => ev.date === dateKey);
            const dayPayments = payments.filter((p) => p.date === dateKey);
            const dayRequests = changeRequests.filter((r) =>
              (r.dateKey || '').split(',').includes(dateKey) ||
              (r.exchangeDate || '').split(',').includes(dateKey)
            );
            const hasPaid = dayPayments.some((p) => p.status === 'paid' && p.confirmedByReceiver);
            const hasPending = dayPayments.some((p) => p.status === 'pending' || (p.status === 'paid' && !p.confirmedByReceiver));

            return (
              <div
                key={dateKey}
                className={`day-cell ${dateKey === todayKey ? 'today' : ''} ${custody ? `state-${custody}` : ''} ${isHoliday ? 'is-holiday' : ''} ${isSchoolDay ? 'is-school' : ''} ${isModified ? 'is-modified' : ''} ${selectedDates.includes(dateKey) ? 'selected' : ''}`}
                onClick={() => setEditingNoteDate(dateKey)}
              >
                <div className="day-main">
                  <div className="day-header" style={{ alignItems: 'flex-start' }}>
                    <span className="day-number">{day}</span>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '3px' }}>
                      <input
                        type="checkbox"
                        className="day-select-checkbox"
                        title="Seleccionar día"
                        checked={selectedDates.includes(dateKey)}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => handleDayClick(dateKey)}
                        style={{ width: '15px', height: '15px', cursor: 'pointer', accentColor: '#2563eb', margin: 0 }}
                      />
                      {(dayEvents.length > 0 || hasPaid || hasPending || note || dayRequests.length > 0 || dayData.photo) && (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '3px', flexWrap: 'wrap', maxWidth: '34px' }}>
                          {dayRequests.length > 0 && (
                            <span title={`Solicitud pendiente (${dayRequests.length})`} style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#ef4444', display: 'inline-block' }} />
                          )}
                          {dayEvents.length > 0 && (
                            <span title={dayEvents.map((ev) => ev.title).join(', ')} style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#6366f1', display: 'inline-block' }} />
                          )}
                          {hasPaid && (
                            <span title={dayPayments.filter((p) => p.status === 'paid' && p.confirmedByReceiver).map((p) => `${p.concept}: ${p.amount}€`).join(', ')} style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
                          )}
                          {hasPending && (
                            <span title={dayPayments.filter((p) => p.status === 'pending' || (p.status === 'paid' && !p.confirmedByReceiver)).map((p) => `${p.concept}: ${p.amount}€ (pendiente)`).join(', ')} style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#f59e0b', display: 'inline-block' }} />
                          )}
                          {note && (
                            <span title={`Nota: ${note}`} style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#8b5cf6', display: 'inline-block' }} />
                          )}
                          {dayData.photo && (
                            <span title="Incluye fotografía" style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#ec4899', display: 'inline-block' }} />
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="day-badges">
                    {custody && <span className="day-badge">{CUSTODY_LABELS[custody]}</span>}
                    {isModified && (
                      <span className="modified-tag" title="Día cambiado" style={{ display: 'inline-flex', alignItems: 'center', padding: '2px 4px' }}>
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <path d="M21 2v6h-6" />
                          <path d="M3 12a9 9 0 0 1 15-6.7L21 8" />
                          <path d="M3 22v-6h6" />
                          <path d="M21 12a9 9 0 0 1-15 6.7L3 16" />
                        </svg>
                      </span>
                    )}
                    {isHoliday && <span className="holiday-tag">{isPendingHoliday ? 'Festivo · Pendiente' : 'Festivo'}</span>}
                    {vacation && !isHoliday && <span className="vacation-tag">Vacaciones</span>}
                  </div>
                  {(dayEvents.length > 0 || hasPaid || hasPending || note || dayRequests.length > 0 || dayData.photo) && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '3px', flexWrap: 'wrap' }}>
                      {dayRequests.length > 0 && (
                        <span
                          title={`Solicitud pendiente (${dayRequests.length})`}
                          style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#ef4444', display: 'inline-block' }}
                        />
                      )}
                      {dayEvents.length > 0 && (
                        <span
                          title={dayEvents.map((ev) => ev.title).join(', ')}
                          style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#6366f1', display: 'inline-block' }}
                        />
                      )}
                      {hasPaid && (
                        <span
                          title={dayPayments.filter((p) => p.status === 'paid').map((p) => `${p.concept}: ${p.amount}€`).join(', ')}
                          style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }}
                        />
                      )}
                      {hasPending && (
                        <span
                          title={dayPayments.filter((p) => p.status === 'pending').map((p) => `${p.concept}: ${p.amount}€ (pendiente)`).join(', ')}
                          style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#f59e0b', display: 'inline-block' }}
                        />
                      )}
                      {note && (
                        <span
                          title={`Nota: ${note}`}
                          style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#8b5cf6', display: 'inline-block' }}
                        />
                      )}
                      {dayData.photo && (
                        <span
                          title="Tiene fotografía"
                          style={{ width: '7px', height: '7px', borderRadius: '50%', background: '#ec4899', display: 'inline-block' }}
                        />
                      )}
                    </div>
                  )}
                  {note && <div className="day-note-preview">{note}</div>}
                </div>
                {isSchoolDay && <div className="school-half">Cole</div>}
              </div>
            );
          })}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '14px', marginTop: '12px', padding: '6px 12px', fontSize: '0.78rem', opacity: 0.85, alignItems: 'center' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#ef4444', display: 'inline-block' }} />
            Solicitud pendiente
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#6366f1', display: 'inline-block' }} />
            Evento / Actividad
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
            Pago realizado
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#f59e0b', display: 'inline-block' }} />
            Pago pendiente
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#8b5cf6', display: 'inline-block' }} />
            Nota
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#ec4899', display: 'inline-block' }} />
            Fotografía
          </span>
        </div>
      </section>

      {changeHistory.length > 0 && (
        <section className="payments-list-card" style={{ marginTop: '20px' }}>
          <h3>Registro de cambios y días a devolver</h3>
          <div className="change-requests-list">
            {changeHistory.map((h) => {
              const [y, m, d] = h.dateKey.split('-');
              const targetLabel = h.targetCustody ? CUSTODY_LABELS[h.targetCustody] : 'Sin asignar';
              const swapText = h.compensationType === 'swap' && h.exchangeDate
                ? `Intercambiado por ${h.exchangeDate.split('-').reverse().join('/')}`
                : h.returned
                  ? 'Devuelto ✅'
                  : 'A devolver ⏳';
              return (
                <div key={h.id} className="change-request-item" style={{ background: '#f8fafc', borderColor: 'var(--border)' }}>
                  <div className="change-request-info">
                    <strong>{`${d}/${m}/${y}`}</strong> → Pasó a <strong>{targetLabel}</strong>
                    <span className="change-request-meta">
                      {swapText}{h.reason ? ` · Motivo: ${h.reason}` : ''}
                    </span>
                  </div>
                  {h.compensationType === 'owed' && onMarkReturned && (
                    <button
                      className={`btn btn-sm ${h.returned ? 'btn-secondary' : 'btn-primary'}`}
                      onClick={() => onMarkReturned(h.id)}
                    >
                      {h.returned ? 'Desmarcar' : 'Marcar devuelto'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <NoteModal
        dateKey={editingNoteDate}
        initialNote={editingNoteDate ? days[editingNoteDate]?.note : ''}
        initialPhoto={editingNoteDate ? (days[editingNoteDate]?.photo || '') : ''}
        initialDayType={editingNoteDate ? (days[editingNoteDate]?.dayType || '') : ''}
        dayEvents={editingNoteDate ? events.filter((ev) => ev.date === editingNoteDate) : []}
        dayPayments={editingNoteDate ? payments.filter((p) => p.date === editingNoteDate) : []}
        onAddEventForDay={(key) => {
          setEditingNoteDate(null);
          if (onOpenQuickEvent) onOpenQuickEvent(key);
          else if (onGoToTab) onGoToTab('events');
        }}
        onEditEvent={() => {
          setEditingNoteDate(null);
          if (onGoToTab) onGoToTab('events');
        }}
        onEditPayment={() => {
          setEditingNoteDate(null);
          if (onGoToTab) onGoToTab('payments');
        }}
        onAddPaymentForDay={(key) => {
          setEditingNoteDate(null);
          if (onOpenQuickPayment) onOpenQuickPayment(key);
          else if (onGoToTab) onGoToTab('payments');
        }}
        onSave={(key, text, photo, dayType) => {
          onUpdateDay(key, days[key]?.custody || null, text || null, photo || '', dayType || '');
          setEditingNoteDate(null);
        }}
        onDelete={(key) => {
          onUpdateDay(key, days[key]?.custody || null, null, '');
          setEditingNoteDate(null);
        }}
        onClose={() => setEditingNoteDate(null)}
      />

      {proposingDate && (
        <ChangeProposalModal
          dateKey={proposingDate.dateKey}
          dateKeys={proposingDate.dateKeys}
          currentCustody={proposingDate.currentCustody}
          parent1Name={CUSTODY_LABELS.me}
          parent2Name={CUSTODY_LABELS.mom}
          onSubmit={(payload) => {
            if (onProposeChange) onProposeChange(payload);
            setSelectedDates([]);
          }}
          onClose={() => setProposingDate(null)}
        />
      )}
      {showBalanceModal && (
        <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && setShowBalanceModal(false)}>
          <div className="modal-content">
            <div className="modal-header">
              <h3>⚖️ Detalle de días pendientes</h3>
              <button className="btn-close" aria-label="Cerrar" onClick={() => setShowBalanceModal(false)}>&times;</button>
            </div>
            <p className="modal-date">
              Te deben: <strong style={{ color: '#10b981' }}>{owedToUs}</strong> · Debes: <strong style={{ color: '#ef4444' }}>{weOwe}</strong>
            </p>
            {owedEntries.length === 0 ? (
              <p className="empty-msg">No hay días pendientes de devolver. ¡Todo al día!</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxHeight: '320px', overflowY: 'auto' }}>
                {owedEntries.map((h) => {
                  const owesUs = h.targetCustody !== currentUser;
                  const formatted = h.dateKey ? h.dateKey.split('-').reverse().join('/') : '';
                  return (
                    <div
                      key={h.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 10px',
                        borderRadius: '8px',
                        borderLeft: `4px solid ${owesUs ? '#10b981' : '#ef4444'}`,
                        background: 'var(--bg-body, #f8fafc)'
                      }}
                    >
                      <div style={{ fontSize: '0.86rem' }}>
                        <strong>{formatted}</strong> ·{' '}
                        <span style={{ color: owesUs ? '#10b981' : '#ef4444', fontWeight: 600 }}>
                          {owesUs ? 'Te deben 1 día' : 'Debes 1 día'}
                        </span>
                        {h.reason && <div style={{ opacity: 0.75, fontSize: '0.8rem' }}>Motivo: {h.reason}</div>}
                      </div>
                      {onMarkReturned && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => onMarkReturned(h.id)}
                        >
                          Devuelto
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <div className="modal-footer" style={{ marginTop: '12px' }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowBalanceModal(false)}>Cerrar</button>
            </div>
          </div>
        </div>
      )}
        </div>
      </div>
    </main>
  );
}
