import { useState } from 'react';

export const DEFAULT_SETTINGS = {
  parent1Name: 'Progenitor 1',
  parent2Name: 'Progenitor 2',
  custodyType: 'shared', // 'shared' | 'me' | 'mom'
  children: [{ id: 'child-1', name: 'Hijo/a 1' }],
  weekdaySchedule: {
    1: 'mom',     // Lunes
    2: 'me',      // Martes
    3: 'mom',     // Miércoles
    4: 'me',      // Jueves
    5: 'weekend'  // Viernes
  },
  weekdayHours: {
    1: 'Salida del cole - 20:00',
    2: 'Salida del cole - 20:00',
    3: 'Salida del cole - 20:00',
    4: 'Salida del cole - 20:00',
    5: 'Salida del cole'
  },
  anchorSaturday: '2026-12-05',
  anchorOwner: 'me',
  weekendPickup: 'Viernes salida del cole',
  weekendDropoff: 'Domingo 20:00',
  holidayFollowsWeekend: true,
  vacationStart2026: 'me',
  vacationPickup: '10:00',
  vacationDropoff: '20:00',
  hasSupport: true,
  monthlySupport: 250,
  temporaryAddons: []
};

const WEEKDAYS = [
  { key: 1, label: 'Lunes' },
  { key: 2, label: 'Martes' },
  { key: 3, label: 'Miércoles' },
  { key: 4, label: 'Jueves' },
  { key: 5, label: 'Viernes' }
];

export default function SettingsModal({ settings, currentUser = 'me', onSave, onApproveProposal, onSaveAndInvite, onClose }) {
  const [form, setForm] = useState(settings);
  const [activeSection, setActiveSection] = useState('weekly'); // 'weekly' | 'weekends' | 'support'

  const handleWeekdayChange = (dayKey, val) => {
    setForm((prev) => ({
      ...prev,
      weekdaySchedule: { ...prev.weekdaySchedule, [dayKey]: val }
    }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      ...form,
      parent1Name: form.parent1Name.trim() || 'Progenitor 1',
      parent2Name: form.parent2Name.trim() || 'Progenitor 2',
      monthlySupport: Number(form.monthlySupport) || 0
    });
    onClose();
  };

  return (
    <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal-content modal-lg">
        <div className="modal-header">
          <h3>Condiciones de Custodia y Pagos</h3>
          <button className="btn-close" aria-label="Cerrar" onClick={onClose}>&times;</button>
        </div>

        <div className="tabs" style={{ marginBottom: '12px', paddingBottom: '8px' }}>
          <button
            type="button"
            className={`tab-btn ${activeSection === 'weekly' ? 'active' : ''}`}
            onClick={() => setActiveSection('weekly')}
          >
            Progenitores y Semana
          </button>
          <button
            type="button"
            className={`tab-btn ${activeSection === 'weekends' ? 'active' : ''}`}
            onClick={() => setActiveSection('weekends')}
          >
            Findes y Vacaciones
          </button>
          <button
            type="button"
            className={`tab-btn ${activeSection === 'support' ? 'active' : ''}`}
            onClick={() => setActiveSection('support')}
          >
            Manutención
          </button>
        </div>

        <form onSubmit={handleSubmit} className="settings-form">
          {activeSection === 'weekly' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '8px' }}>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: '0.78rem' }}>Nombre Progenitor 1</label>
                  <input
                    type="text"
                    value={form.parent1Name}
                    onChange={(e) => setForm({ ...form, parent1Name: e.target.value })}
                    disabled={currentUser === 'mom'}
                    title={currentUser === 'mom' ? 'Solo el otro progenitor puede cambiar su propio nombre' : ''}
                    style={{ fontSize: '0.82rem', padding: '5px 8px' }}
                    required
                  />
                </div>
                <div className="form-group" style={{ marginBottom: 0 }}>
                  <label style={{ fontSize: '0.78rem' }}>Nombre Progenitor 2</label>
                  <input
                    type="text"
                    value={form.parent2Name}
                    onChange={(e) => setForm({ ...form, parent2Name: e.target.value })}
                    disabled={currentUser === 'me'}
                    title={currentUser === 'me' ? 'Solo el otro progenitor puede cambiar su propio nombre' : ''}
                    style={{ fontSize: '0.82rem', padding: '5px 8px' }}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Tipo de custodia</label>
                <select
                  value={form.custodyType || 'shared'}
                  onChange={(e) => setForm({ ...form, custodyType: e.target.value })}
                >
                  <option value="shared">Custodia compartida</option>
                  <option value="me">Custodia de {form.parent1Name || 'Progenitor 1'}</option>
                  <option value="mom">Custodia de {form.parent2Name || 'Progenitor 2'}</option>
                </select>
              </div>

              <h4 className="settings-section-title">Hijos / Hijas</h4>
              <div className="addons-box">
                <div className="addons-header">
                  <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                    Añade los hijos para asignarles gastos y eventos
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        children: [
                          ...(prev.children || []),
                          { id: Date.now().toString(36), name: '' }
                        ]
                      }))
                    }
                  >
                    + Añadir hijo/a
                  </button>
                </div>
                {(form.children || []).map((child, idx) => (
                  <div key={child.id} className="addon-row">
                    <input
                      type="text"
                      placeholder={`Nombre hijo/a ${idx + 1}`}
                      value={child.name}
                      onChange={(e) => {
                        const next = [...(form.children || [])];
                        next[idx] = { ...child, name: e.target.value };
                        setForm({ ...form, children: next });
                      }}
                    />
                    {(form.children || []).length > 1 && (
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            children: (prev.children || []).filter((c) => c.id !== child.id)
                          }))
                        }
                      >
                        &times;
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <h4 className="settings-section-title">Fondo de pantalla (marca de agua)</h4>
              <div className="addons-row" style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <label className="btn btn-secondary btn-sm">
                  Elegir imagen de fondo
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const reader = new FileReader();
                      reader.onload = (ev) => {
                        setForm((prev) => ({ ...prev, backgroundImage: ev.target.result }));
                      };
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
                {form.backgroundImage && (
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => setForm((prev) => ({ ...prev, backgroundImage: '' }))}
                  >
                    Quitar fondo
                  </button>
                )}
              </div>

              <h4 className="settings-section-title">Reparto semanal y horarios (Lunes a Viernes)</h4>
              <div className="settings-weekdays">
                {WEEKDAYS.map((wd) => (
                  <div key={wd.key} className="form-group">
                    <label>{wd.label}</label>
                    <select
                      value={form.weekdaySchedule[wd.key]}
                      onChange={(e) => handleWeekdayChange(wd.key, e.target.value)}
                    >
                      <option value="me">{form.parent1Name || 'Progenitor 1'}</option>
                      <option value="mom">{form.parent2Name || 'Progenitor 2'}</option>
                      <option value="shared">Compartido</option>
                      <option value="weekend">Alternos</option>
                    </select>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginTop: '4px' }}>
                      {(() => {
                        const raw = form.weekdayHours?.[wd.key] || '';
                        const isFullDay = raw === 'Día completo';
                        const parts = isFullDay ? [] : raw.split('-').map((s) => s.trim());
                        const pRaw = parts[0] || '';
                        const dRaw = parts[1] || '';

                        const isPreset = (v) => v === 'Salida del cole' || v === 'Entrada del cole';
                        const pMode = isFullDay ? 'Día completo' : isPreset(pRaw) ? pRaw : 'time';
                        const dMode = isPreset(dRaw) ? dRaw : 'time';

                        const pTime = /^\d{2}:\d{2}$/.test(pRaw) ? pRaw : '';
                        const dTime = /^\d{2}:\d{2}$/.test(dRaw) ? dRaw : '';

                        const updateHours = (val) =>
                          setForm((prev) => ({
                            ...prev,
                            weekdayHours: { ...(prev.weekdayHours || {}), [wd.key]: val }
                          }));

                        const savePair = (nextP, nextD) => {
                          if (!nextP && !nextD) updateHours('');
                          else updateHours(`${nextP || ''} - ${nextD || ''}`.trim());
                        };

                        return (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexWrap: 'wrap' }}>
                            <select
                              value={pMode}
                              onChange={(e) => {
                                const m = e.target.value;
                                if (m === 'Día completo') updateHours('Día completo');
                                else if (m === 'time') savePair(pTime, dRaw);
                                else savePair(m, dRaw);
                              }}
                              style={{ fontSize: '0.75rem', padding: '3px 4px', flex: '1 1 95px', minWidth: 0 }}
                            >
                              <option value="time">Hora</option>
                              <option value="Salida del cole">Salida cole</option>
                              <option value="Entrada del cole">Entrada cole</option>
                              <option value="Día completo">Día completo</option>
                            </select>
                            {pMode === 'time' && (
                              <input
                                type="time"
                                value={pTime}
                                onChange={(e) => savePair(e.target.value, dRaw)}
                                style={{ width: '78px', fontSize: '0.75rem', padding: '2px 4px' }}
                              />
                            )}

                            {!isFullDay && (
                              <>
                                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>-</span>
                                <select
                                  value={dMode}
                                  onChange={(e) => {
                                    const m = e.target.value;
                                    if (m === 'time') savePair(pRaw, dTime);
                                    else savePair(pRaw, m);
                                  }}
                                  style={{ fontSize: '0.75rem', padding: '3px 4px', flex: '1 1 95px', minWidth: 0 }}
                                >
                                  <option value="time">Hora</option>
                                  <option value="Entrada del cole">Entrada cole</option>
                                  <option value="Salida del cole">Salida cole</option>
                                </select>
                                {dMode === 'time' && (
                                  <input
                                    type="time"
                                    value={dTime}
                                    onChange={(e) => savePair(pRaw, e.target.value)}
                                    style={{ width: '78px', fontSize: '0.75rem', padding: '2px 4px' }}
                                  />
                                )}
                              </>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {activeSection === 'weekends' && (
            <>
              <div className="settings-grid">
            <div className="form-group">
              <label>Sábado de referencia (alternos)</label>
              <input
                type="date"
                value={form.anchorSaturday}
                onChange={(e) => setForm({ ...form, anchorSaturday: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Ese fin de semana le toca a</label>
              <select
                value={form.anchorOwner}
                onChange={(e) => setForm({ ...form, anchorOwner: e.target.value })}
              >
                <option value="me">{form.parent1Name || 'Progenitor 1'}</option>
                <option value="mom">{form.parent2Name || 'Progenitor 2'}</option>
                <option value="shared">Compartido</option>
              </select>
            </div>
            <div className="form-group">
              <label>Recogida fin de semana</label>
              <input
                type="text"
                list="pickup-options"
                placeholder="Ej. Viernes salida del cole"
                value={form.weekendPickup || ''}
                onChange={(e) => setForm({ ...form, weekendPickup: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Entrega fin de semana</label>
              <input
                type="text"
                list="dropoff-options"
                placeholder="Ej. Domingo 20:00 o Lunes entrada al cole"
                value={form.weekendDropoff || ''}
                onChange={(e) => setForm({ ...form, weekendDropoff: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>1.er turno vacaciones (años pares, ej. 2026)</label>
              <select
                value={form.vacationStart2026}
                onChange={(e) => setForm({ ...form, vacationStart2026: e.target.value })}
              >
                <option value="me">{form.parent1Name || 'Progenitor 1'}</option>
                <option value="mom">{form.parent2Name || 'Progenitor 2'}</option>
              </select>
            </div>
            <div className="form-group">
              <label>Manutención mensual habitual (€)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.monthlySupport}
                onChange={(e) => setForm({ ...form, monthlySupport: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Recogida vacaciones</label>
              <input
                type="text"
                list="pickup-options"
                placeholder="Ej. Salida del cole o 10:00"
                value={form.vacationPickup || ''}
                onChange={(e) => setForm({ ...form, vacationPickup: e.target.value })}
              />
            </div>
            <div className="form-group">
              <label>Entrega vacaciones</label>
              <input
                type="text"
                list="dropoff-options"
                placeholder="Ej. Entrada al cole o 20:00"
                value={form.vacationDropoff || ''}
                onChange={(e) => setForm({ ...form, vacationDropoff: e.target.value })}
              />
            </div>
          </div>

          <datalist id="pickup-options">
            <option value="Salida del cole" />
            <option value="Viernes salida del cole" />
            <option value="10:00" />
            <option value="17:00" />
          </datalist>
          <datalist id="dropoff-options">
            <option value="Domingo 20:00" />
            <option value="Domingo 18:00" />
            <option value="Sábado 20:00" />
            <option value="Lunes entrada al cole" />
            <option value="Entrada al cole" />
            <option value="20:00" />
          </datalist>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={form.holidayFollowsWeekend}
                  onChange={(e) => setForm({ ...form, holidayFollowsWeekend: e.target.checked })}
                />
                <span>Los festivos consecutivos previos o posteriores al fin de semana siguen con el mismo progenitor</span>
              </label>
            </>
          )}

          {activeSection === 'support' && (
            <>
              <label className="checkbox-row">
            <input
              type="checkbox"
              checked={form.hasSupport !== false}
              onChange={(e) => setForm({ ...form, hasSupport: e.target.checked })}
            />
            <span>Hay pensión de manutención mensual fija</span>
          </label>

          {form.hasSupport !== false && (
            <div className="form-group">
              <label>Cuantía fija mensual (€)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={form.monthlySupport}
                onChange={(e) => setForm({ ...form, monthlySupport: e.target.value })}
              />
            </div>
          )}

          <div className="addons-box">
            <div className="addons-header">
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)' }}>
                Añadidos temporales (ej. Comedor, Guardería)
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    temporaryAddons: [
                      ...(prev.temporaryAddons || []),
                      { id: Date.now().toString(36), name: '', amount: 0, active: true }
                    ]
                  }))
                }
              >
                + Añadir concepto
              </button>
            </div>
            {(form.temporaryAddons || []).map((addon, idx) => {
              const selectedMonths = addon.months || [];
              const MONTH_SHORT = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
              const toggleMonth = (mNum) => {
                const next = [...(form.temporaryAddons || [])];
                const exists = selectedMonths.includes(mNum);
                const nextMonths = exists
                  ? selectedMonths.filter((m) => m !== mNum)
                  : [...selectedMonths, mNum].sort((a, b) => a - b);
                next[idx] = { ...addon, months: nextMonths };
                setForm({ ...form, temporaryAddons: next });
              };

              return (
                <div key={addon.id} className="addon-item">
                  <div className="addon-row">
                    <input
                      type="checkbox"
                      checked={addon.active}
                      title="Activar/desactivar este añadido"
                      onChange={(e) => {
                        const next = [...(form.temporaryAddons || [])];
                        next[idx] = { ...addon, active: e.target.checked };
                        setForm({ ...form, temporaryAddons: next });
                      }}
                    />
                    <input
                      type="text"
                      placeholder="Ej. Comedor del cole"
                      value={addon.name}
                      onChange={(e) => {
                        const next = [...(form.temporaryAddons || [])];
                        next[idx] = { ...addon, name: e.target.value };
                        setForm({ ...form, temporaryAddons: next });
                      }}
                    />
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      placeholder="€"
                      style={{ width: '90px' }}
                      value={addon.amount === 0 || addon.amount === '' || addon.amount === undefined ? '' : addon.amount}
                      onChange={(e) => {
                        const next = [...(form.temporaryAddons || [])];
                        const val = e.target.value;
                        next[idx] = { ...addon, amount: val === '' ? '' : Number(val) };
                        setForm({ ...form, temporaryAddons: next });
                      }}
                    />
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          temporaryAddons: (prev.temporaryAddons || []).filter((a) => a.id !== addon.id)
                        }))
                      }
                    >
                      &times;
                    </button>
                  </div>
                  <div className="addon-months">
                    <span className="addon-months-label">
                      {selectedMonths.length === 0 ? 'Todos los meses:' : 'Solo meses:'}
                    </span>
                    {MONTH_SHORT.map((mLabel, mIdx) => {
                      const mNum = mIdx + 1;
                      const isSelected = selectedMonths.includes(mNum);
                      return (
                        <button
                          key={mNum}
                          type="button"
                          className={`month-pill ${isSelected ? 'active' : ''}`}
                          onClick={() => toggleMonth(mNum)}
                        >
                          {mLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
            </>
          )}

          <div className="modal-footer" style={{ marginTop: '16px' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
              Dejar pendiente
            </button>
            <div className="modal-footer-right">
              {onSaveAndInvite && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    onSave({
                      ...form,
                      parent1Name: form.parent1Name.trim() || 'Progenitor 1',
                      parent2Name: form.parent2Name.trim() || 'Progenitor 2',
                      monthlySupport: Number(form.monthlySupport) || 0
                    });
                    onClose();
                    onSaveAndInvite();
                  }}
                >
                  Guardar e invitar pareja
                </button>
              )}
              {onApproveProposal && (
                <button type="button" className="btn btn-primary btn-sm" onClick={onApproveProposal}>
                  Aceptar propuesta
                </button>
              )}
              <button type="submit" className="btn btn-primary btn-sm">Guardar condiciones</button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
