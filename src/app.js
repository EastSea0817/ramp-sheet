import { $, h } from './dom.js';
import { LANGS, translator } from './i18n.js';
import { ADA } from './ramp.js';
import { length, reading } from './format.js';
import { createStage } from './measure-ui.js';
import { combine, renderResult } from './result-ui.js';
import { decode, encode } from './share.js';

const KEY = 'rampsheet';
const browserLang = (navigator.language || 'en').slice(0, 2);
const state = { lang: browserLang in LANGS ? browserLang : 'en', units: 'imperial', risers: [], porch: false, out: null, side: null, layout: null };
let mode = 'step', samples = 0;
let t = translator(state.lang);

const store = {
  load() { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } },
  save() { try { localStorage.setItem(KEY, JSON.stringify({ lang: state.lang, plan: encode(state) })); } catch { /* private mode */ } },
};
const saved = store.load();
if (saved?.lang in LANGS) state.lang = saved.lang;
const fromLink = location.hash.startsWith('#p=') ? decode(location.hash.slice(3)) : null;
Object.assign(state, fromLink ?? (saved?.plan && decode(saved.plan)) ?? {});

const perUnit = () => (state.units === 'metric' ? 1 / 0.0254 : 12);       // yard sizes: m or ft
const perSmall = () => (state.units === 'metric' ? 1 / 2.54 : 1);         // step heights: cm or in
const parse = (s) => { const v = Number(s.trim().replace(',', '.')); return s.trim() && Number.isFinite(v) ? v : null; };

const stage = createStage({ t: (...a) => t(...a), onChange: renderStage });

function renderStage() {
  const n = stage.count, r = stage.read();
  $('#prompt').textContent = r?.error ? t('bad') : n >= 6 ? t('adjust') : `${n + 1}/6  ${t(mode === 'door' && n >= 4 ? `d${n}` : `p${n}`)}`;
  $('#undo').disabled = $('#restart').disabled = n === 0;
  document.querySelectorAll('#pad button').forEach((b) => { b.disabled = n === 0; });
  $('#auto').hidden = !stage.isSample;
  const out = $('#readout');
  const good = r && !r.error;
  $('#add').hidden = !(good && mode === 'step' && r.value > 0.25);
  if (!good) return out.replaceChildren();
  const text = reading(r, state.units);
  if (mode === 'step') out.replaceChildren(`${t('result')}: `, h('b', {}, text));
  else {
    const key = r.value - r.margin >= ADA.doorway ? 'doorOk' : r.value + r.margin < ADA.doorway ? 'doorBad' : 'doorMaybe';
    out.replaceChildren(t(key, { x: text }));
  }
}

function renderSteps() {
  const items = state.risers.map((r, i) => h('li', {}, h('span', {}, `${t('stepN', { n: i + 1 })}: ${reading(r, state.units)}`),
    h('button', { type: 'button', 'aria-label': `${t('remove')} ${t('stepN', { n: i + 1 })}`, onclick: () => { state.risers.splice(i, 1); changed(); } }, t('remove'))));
  if (items.length) items.push(h('li', { className: 'total' }, `${t('totalRise')}: ${reading(combine(state.risers), state.units)}`));
  $('#steps').replaceChildren(...items);
  $('#stepsNote').textContent = state.risers.length ? t('more') : t('noSteps');
}

function renderText() {
  t = translator(state.lang);
  document.documentElement.lang = state.lang;
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
  document.querySelectorAll('[data-l]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.l)));
  $('#how').textContent = t(mode === 'door' ? 'howDoor' : 'howStep');
  $('#typedUnit').textContent = state.units === 'metric' ? 'cm' : 'in';
  document.querySelectorAll('.lu').forEach((el) => { el.textContent = t(state.units === 'metric' ? 'm' : 'ft'); });
  $('#typedErr').textContent = '';
}

function renderInputs() {
  $('#lang').value = state.lang; $('#units').value = state.units;
  document.querySelectorAll('[name=porch]').forEach((r) => { r.checked = (r.value === 'yes') === state.porch; });
  for (const k of ['out', 'side']) $(`#${k}`).value = state[k] === null ? '' : String(+(state[k] / perUnit()).toFixed(2));
}

const link = () => `${location.origin}${location.pathname}#p=${encode(state)}`;
function renderPlan() {
  renderResult($('#result'), state, t, { link, setLayout: (id) => { state.layout = id; changed(); $(`[name=shape][value=${id}]`)?.focus(); } });
}
function changed() { store.save(); renderSteps(); renderPlan(); }
function addStep(r) { state.risers.push(r); state.layout = null; changed(); }

async function openPhoto(src, known) {
  try { await stage.load(src, known); $('#work').scrollIntoView({ block: 'nearest' }); }
  catch { $('#work').hidden = false; $('#prompt').textContent = t('badPhoto'); }
}
async function openSample() {
  const id = `step-${(samples % 2) + 1}`;
  const truth = await (await fetch('samples/truth.json')).json();
  $('#ref').value = 'letterHalf';
  if (mode !== 'step') { $('[name=mode][value=step]').click(); }
  await openPhoto(`samples/${id}.jpg`, truth[id].points);
}

$('#lang').append(...Object.entries(LANGS).map(([v, n]) => h('option', { value: v, lang: v }, n)));
$('#lang').addEventListener('change', (e) => { state.lang = e.target.value; renderText(); renderStage(); changed(); });
$('#units').addEventListener('change', (e) => { state.units = e.target.value; renderText(); renderInputs(); renderStage(); changed(); });
document.querySelectorAll('[name=mode]').forEach((r) => r.addEventListener('change', () => { mode = r.value; stage.setMode(mode); renderText(); renderStage(); }));
document.querySelectorAll('[name=porch]').forEach((r) => r.addEventListener('change', () => { state.porch = r.value === 'yes'; state.layout = null; changed(); }));
for (const k of ['out', 'side']) $(`#${k}`).addEventListener('input', (e) => {
  const v = parse(e.target.value);
  state[k] = v > 0 ? v * perUnit() : null; state.layout = null; changed();
});
$('#file').addEventListener('change', (e) => { const f = e.target.files[0]; if (f) openPhoto(URL.createObjectURL(f)); e.target.value = ''; });
$('#sample').addEventListener('click', openSample);
$('#add').addEventListener('click', () => {
  const r = stage.read();
  if (!r || r.error) return;
  if (stage.isSample) samples++;
  stage.close(); addStep(r); $('#sample').focus();
});
$('#typed').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = parse($('#typedValue').value), inches = v === null ? 0 : v * perSmall();
  if (inches < 0.25 || inches > 60) {
    $('#typedErr').textContent = t('badNumber', { a: length(0.25, state.units), b: length(60, state.units) });
    return $('#typedValue').focus();
  }
  $('#typedErr').textContent = ''; $('#typedValue').value = '';
  addStep({ value: inches, margin: 0 });
});

renderText(); renderInputs(); renderStage(); renderSteps(); renderPlan();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
