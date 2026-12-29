import { modes, profileFor, measured } from './scales/profiles.js';
import { PER_LAYER } from './large/sluice.js';
import { guide, I18N, scenes } from './i18n.js';

export const $ = (id) => document.getElementById(id);
export const all = (selector) => [...document.querySelectorAll(selector)];
export const on = (id, fn) => $(id).addEventListener('click', fn);
export const value = (name) => Number($(name + 'Slider').value);
import { sharedTrials } from './measurement-link.js';
const preview = (path) => globalThis.labPreviews?.[path] ?? path;
const sprite = () => (globalThis.labPreviews ? '#lucide-' : './vendor/icons/sprite.svg#');
export const icon = (name) => '<svg aria-hidden="true"><use href="' + sprite() + name + '"/></svg>';

export function active(selector, match) {
  for (const el of all(selector)) {
    const selected = match(el);
    el.classList.toggle('active', selected);
    el.setAttribute('aria-pressed', String(selected));
  }
}

export function prepareLayout() {
  for (const el of all('[data-icon]')) el.outerHTML = icon(el.dataset.icon);
  $('modeGroup').innerHTML = Object.entries(modes).map(([id, m]) =>
    '<button data-lab-mode="' + id + '" aria-pressed="false"><b></b><small>' + m.range + '</small></button>',
  ).join('');
  $('presetGrid').innerHTML = Object.keys(scenes)
    .map(
      (id) =>
        (id === 'sieve' ? '<div class="category" data-i18n="modesTitle"></div>' : '') +
        (id === 'spectrometer' ? '<div class="category" data-i18n="arrays"></div>' : '') +
        (id === 'suspension'
          ? '<div class="category" data-i18n="large"></div>'
          : id === 'bridge'
            ? '<div class="category" data-i18n="trials"></div>'
            : id === 'stack'
              ? '<div class="category" data-i18n="basic"></div>'
              : '') +
        '<button data-family="' + (profileFor(id)?.mode ?? 'original') + '" data-scene="' +
        id +
        '"><img src="' +
        preview((sharedTrials.includes(id) ? './src/previews/' : './assets/') + id + '.webp') +
        '" alt="">' +
        '<span><b></b><small></small></span>' +
        '</button>',
    )
    .join('');
  $('count').textContent = Object.keys(scenes).length;
  on('scenes', () => setDrawer('library'));
  on('settings', () => setDrawer('dock'));
  for (const id of ['closeDock', 'closeLibrary', 'shade']) on(id, () => setDrawer());
  window.addEventListener('resize', () => {
    if (window.innerWidth > 1050) setDrawer();
  });
  for (const [modal, open, close] of [
    ['pythonModal', 'openPythonModalBtn', 'closePython'],
    ['helpModal', 'help', 'closeHelp'],
    ['dataModal', 'expandGraph', 'closeData'],
  ]) {
    on(open, () => {
      if (modal === 'dataModal') $('scopeLarge').append($('scope'));
      $(modal).showModal();
    });
    on(close, () => $(modal).close());
    $(modal).addEventListener('click', (ev) => {
      const rect = $(modal).getBoundingClientRect();
      if (ev.clientX < rect.left || ev.clientY < rect.top || ev.clientX > rect.right || ev.clientY > rect.bottom)
        $(modal).close();
    });
  }
  $('dataModal').addEventListener('close', () => $('scopeSlot').append($('scope')));
  on('export', () => setMenu($('exportMenu').hidden));
  document.addEventListener('click', (ev) => {
    if (!$('export').contains(ev.target)) setMenu(false);
  });
  on('copyPythonBtn', async () => {
    const t = I18N[document.documentElement.lang === 'en' ? 'en' : 'zh'];
    try {
      await navigator.clipboard.writeText($('pythonCodeBlock').textContent);
      $('copyPythonBtn').textContent = t.copied;
    } catch {
      const range = document.createRange();
      range.selectNodeContents($('pythonCodeBlock'));
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      $('copyPythonBtn').textContent = t.select;
    }
    setTimeout(() => {
      $('copyPythonBtn').textContent = t.modalCopy;
    }, 1800);
  });
}

export function setDrawer(name = '') {
  document.body.dataset.drawer = name;
  $('shade').hidden = !name;
}

export function setMenu(open) {
  $('exportMenu').hidden = !open;
  $('export').setAttribute('aria-expanded', String(open));
}

export function localize(lang) {
  const t = I18N[lang];
  const idx = lang === 'zh' ? 0 : 1;
  document.documentElement.lang = idx ? 'en' : 'zh-CN';
  document.title = 'PhysX Lab · ' + t.title;
  $('langToggleBtn').querySelector('span').textContent = idx ? '中文' : 'EN';
  $('sceneSearch').placeholder = t.search;
  for (const el of all('[data-i18n]')) el.textContent = t[el.dataset.i18n];
  for (const el of all('[data-title]')) {
    el.title = t[el.dataset.title];
    if (!el.textContent.trim()) el.setAttribute('aria-label', el.title);
  }
  for (const el of all('[data-aria]')) el.setAttribute('aria-label', t[el.dataset.aria]);
  for (const btn of all('[data-lab-mode]')) {
    btn.querySelector('b').textContent = modes[btn.dataset.labMode].name[idx];
  }
  for (const btn of all('[data-scene]')) {
    const [title, sub] = scenes[btn.dataset.scene][idx];
    btn.querySelector('b').textContent = title;
    btn.querySelector('small').textContent = sub;
  }
  $('keys').innerHTML = guide
    .map((row) =>
      row.length === 2
        ? '<p>' + row[idx] + '</p>'
        : '<div>' + row[idx * 2] + '<kbd>' + row[idx * 2 + 1] + '</kbd></div>',
    )
    .join('');
}

export function updateRange(el) {
  const fraction = (Number(el.value) - el.min) / (el.max - el.min || 1);
  el.style.setProperty('--fill', 100 * fraction + '%');
}

const formats = {
  grainLayers: (v) => (PER_LAYER * v).toLocaleString('en-US'),
  grav: (v) => v.toFixed(2) + ' m/s²',
  fric: (v) => v.toFixed(2),
  rest: (v) => v.toFixed(2),
  kick: (v) => v.toFixed(1) + ' m/s',
  solverIter: (v) => v + ' / ' + Math.max(1, Math.round(v / 4)),
};
const units = { power: ' m/s', blastRadius: ' m', wreckMass: ' kg', j1: '°', j2: '°', j3: '°', j4: '°' };
let toolProfile;
export function setToolProfile(profile) {
  toolProfile = profile;
  setRange('power');
  setRange('blastRadius');
}
export function setRange(name, next) {
  const el = $(name + 'Slider');
  if (next !== undefined) el.value = String(next);
  const v = Number(el.value);
  $(name + 'Val').textContent = toolProfile && (name === 'power' || name === 'blastRadius')
    ? measured(v, units[name].trim(), toolProfile)
    : formats[name]?.(v) ?? v + (units[name] ?? '');
  updateRange(el);
}

export function range(name, handler) {
  const el = $(name + 'Slider');
  setRange(name);
  el.addEventListener('input', () => {
    setRange(name);
    handler?.(value(name));
  });
}

export function customControls(descriptors, lang, change) {
  const block = $('customControls');
  block.replaceChildren();
  descriptors?.forEach((d, i) => {
    const label = d.label[lang === 'zh' ? 0 : 1];
    if (d.onClick) {
      const btn = document.createElement('button');
      btn.className = block.querySelector('button') ? 'sub-action' : 'blue';
      btn.textContent = label;
      btn.addEventListener('click', () => {
        d.onClick();
        change(d, i);
      });
      block.append(btn);
      return;
    }
    const item = document.createElement('label');
    item.className = 'slider-item';
    item.innerHTML = '<span class="slider-head"><span></span><output></output></span><input type="range">';
    item.querySelector('span span').textContent = label;
    const el = item.querySelector('input');
    for (const key of ['min', 'max', 'step', 'value']) el[key] = d[key];
    const refresh = () => {
      item.querySelector('output').textContent = el.value + (d.unit ?? '');
      updateRange(el);
    };
    refresh();
    el.addEventListener('input', () => {
      d.value = Number(el.value);
      refresh();
      if (!d.restart) {
        d.onInput(d.value);
        change(d, i);
      }
    });
    if (d.restart)
      el.addEventListener('change', () => {
        d.value = Number(el.value);
        change(d, i);
        document.querySelectorAll('#customControls input')[i]?.focus({ preventScroll: true });
      });
    block.append(item);
  });
}

let toastTimeout;
export function toast(message) {
  const el = document.querySelector('.toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    el.hidden = true;
  }, 2400);
}

export function clock(seconds) {
  const ticks = Math.round(seconds * 100);
  const pad = (v) => String(v).padStart(2, '0');
  return pad(Math.floor(ticks / 6000)) + ':' + pad(Math.floor(ticks / 100) % 60) + '.' + pad(ticks % 100);
}
