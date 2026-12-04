import { useState } from 'react';

export const DEFAULT_SETTINGS = {
  parent1Name: 'Alberto',
  parent2Name: 'Anabel',
  weekdaySchedule: {
    1: 'mom',     // Lunes
    2: 'me',      // Martes
    3: 'mom',     // Miércoles
    4: 'me',      // Jueves
    5: 'weekend'  // Viernes
  },
  anchorSaturday: '2026-12-05',
  anchorOwner: 'me',
  holidayFollowsWeekend: true,
  vacationStart2026: 'me',
  monthlySupport: 250
};

const WEEKDAYS = [
  { key: 1, label: 'Lunes' },
  { key: 2, label: 'Martes' },
  { key: 3, label: 'Miércoles' },
  { key: 4, label: 'Jueves' },
  { key: 5, label: 'Viernes' }
];

export default function SettingsModal({ settings, onSave, onClose }) {
  const [form, setForm] = useState(settings);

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

        <form onSubmit={handleSubmit} className="settings-form">
          <div className="settings-grid">
            <div className="form-group">
              <label>Nombre Progenitor 1</label>
              <input
                type="text"
                value={form.parent1Name}
                onChange={(e) => setForm({ ...form, parent1Name: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Nombre Progenitor 2</label>
              <input
                type="text"
                value={form.parent2Name}
                onChange={(e) => setForm({ ...form, parent2Name: e.target.value })}
                required
              />
            </div>
          </div>

          <h4 className="settings-section-title">Reparto semanal (Lunes a Viernes)</h4>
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
                  <option value="weekend">Según fin de semana</option>
                </select>
              </div>
            ))}
          </div>

          <h4 className="settings-section-title">Fines de semana, festivos y vacaciones</h4>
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
              </select>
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
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={form.holidayFollowsWeekend}
              onChange={(e) => setForm({ ...form, holidayFollowsWeekend: e.target.checked })}
            />
            <span>Los festivos consecutivos previos o posteriores al fin de semana siguen con el mismo progenitor</span>
          </label>

          <div className="modal-footer" style={{ marginTop: '16px' }}>
            <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn btn-primary btn-sm">Guardar condiciones</button>
          </div>
        </form>
      </div>
    </div>
  );
}
