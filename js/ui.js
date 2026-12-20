(function () {
  'use strict';

  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const startOfWeek = d => addDays(d, -((d.getDay() + 6) % 7));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const midnight = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
  const daysBetween = (a, b) => Math.round((b - a) / 864e5);
  const fmtDate = s => parse(s).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });
  const MONTHS = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];

  window.U = { pad, iso, parse, addDays, startOfWeek, esc, midnight, daysBetween, fmtDate, MONTHS };

  // окно с формой
  window.Modal = {
    close() { const o = document.getElementById('modalOv'); if (o) o.remove(); },

    open(cfg) {
      this.close();
      const vals = cfg.values || {};
      const fields = cfg.fields.map(f => {
        const v = vals[f.name] != null ? vals[f.name] : '';
        let input;
        if (f.type === 'textarea') {
          input = `<textarea name="${f.name}" rows="${f.rows || 4}" placeholder="${U.esc(f.placeholder || '')}">${U.esc(v)}</textarea>`;
        } else if (f.type === 'select') {
          input = `<select name="${f.name}">${f.options.map(o => `<option value="${U.esc(o[0])}"${String(o[0]) === String(v) ? ' selected' : ''}>${U.esc(o[1])}</option>`).join('')}</select>`;
        } else {
          input = `<input name="${f.name}" type="${f.type || 'text'}" value="${U.esc(v)}" placeholder="${U.esc(f.placeholder || '')}" autocomplete="off">`;
        }
        return `<label class="mf"><span>${f.label}</span>${input}</label>`;
      }).join('');

      const ov = document.createElement('div');
      ov.className = 'modal-ov'; ov.id = 'modalOv';
      ov.innerHTML = `<form class="modal${cfg.wide ? ' wide' : ''}">
        <h3>${U.esc(cfg.title)}</h3>${fields}
        <div class="mbtns">
          ${cfg.onDelete ? '<button type="button" class="btn ghost danger" data-m="del">Удалить</button>' : ''}
          <span style="flex:1"></span>
          <button type="button" class="btn ghost" data-m="cancel">Отмена</button>
          <button class="btn">${cfg.submit || 'Сохранить'}</button>
        </div></form>`;
      document.body.appendChild(ov);

      const form = ov.querySelector('form');
      form.addEventListener('submit', e => {
        e.preventDefault();
        const out = {};
        for (const f of cfg.fields) {
          const el = form.elements[f.name];
          out[f.name] = el.value.trim();
          if (f.required && !out[f.name]) { el.focus(); return; }
        }
        cfg.onSubmit(out);
        Modal.close();
      });
      form.addEventListener('click', e => {
        const b = e.target.closest('[data-m]');
        if (!b) return;
        if (b.dataset.m === 'cancel') Modal.close();
        if (b.dataset.m === 'del' && confirm('Удалить безвозвратно?')) { cfg.onDelete(); Modal.close(); }
      });
      ov.addEventListener('mousedown', e => { if (e.target === ov) Modal.close(); });
      const first = form.querySelector('input,textarea,select');
      if (first) first.focus();
    }
  };

  document.addEventListener('keydown', e => { if (e.key === 'Escape') Modal.close(); });
})();