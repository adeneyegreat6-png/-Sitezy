import { OPTIONS } from './options.mjs';

const $ = (sel) => document.querySelector(sel);
const form = $('#enquiry');
const KEY = 'sitezy-enquiry';
const startedAt = Date.now();

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function text(name, label, { type = 'text', hint = '', required = false, auto = 'off', area = false, max = 200 } = {}) {
  const described = `${hint ? `${name}-hint ` : ''}${name}-error`;
  const attrs = `id="${name}" name="${name}" maxlength="${max}" autocomplete="${auto}" aria-describedby="${described}" ${required ? 'required' : ''}`;
  return `<div class="field">
    <label for="${name}">${label}${required ? '' : ' (optional)'}</label>
    ${hint ? `<p class="hint" id="${name}-hint">${hint}</p>` : ''}
    ${area ? `<textarea rows="3" ${attrs}></textarea>` : `<input type="${type}" ${attrs}>`}
    <p class="error" id="${name}-error"></p>
  </div>`;
}

function choices(name, legend, list, type) {
  return `<fieldset class="group" aria-describedby="${name}-error">
    <legend>${legend}</legend>
    ${list.map((v) => `<label class="choice"><input type="${type}" name="${name}" value="${esc(v)}"> ${v}</label>`).join('')}
    <p class="error" id="${name}-error"></p>
  </fieldset>`;
}

const styleCards = `<fieldset class="group">
  <legend>Which styles do you like? (optional)</legend>
  <div class="styles">${OPTIONS.styles.map((s) => `<label class="choice">
    <span class="sample sample-${s.sample}" aria-hidden="true"><b>Your business</b><i></i><i></i><em></em></span>
    <span><input type="checkbox" name="styles" value="${s.value}"> ${s.value}</span>
  </label>`).join('')}</div>
</fieldset>`;

const STEPS = [
  { title: 'Your business', html:
    text('businessName', 'Business name', { required: true, auto: 'organization' }) +
    text('businessType', 'What type of business is it?', { required: true, hint: 'For example: café, plumber, hairdresser' }) },
  { title: 'Are you online already?', html:
    text('currentLink', 'Your website or social media page', { hint: 'Paste the address, or leave this empty', max: 300 }) },
  { title: 'What should your website do?', html: choices('goals', 'Choose all that matter', OPTIONS.goals, 'checkbox') },
  { title: 'What do you want on it?', html:
    choices('pages', 'Choose any pages or features (optional)', OPTIONS.pages, 'checkbox') +
    text('otherPages', 'Anything else?', { max: 500 }) },
  { title: 'What do you like the look of?', html:
    styleCards + text('likedSites', 'Websites you like', { area: true, hint: 'Paste any links, one on each line', max: 1000 }) },
  { title: 'Budget and timing', html:
    choices('budget', 'What is your budget?', OPTIONS.budget, 'radio') +
    choices('timing', 'When do you need it?', OPTIONS.timing, 'radio') },
  { title: 'How can I reach you?', html:
    text('name', 'Your name', { required: true, auto: 'name' }) +
    text('email', 'Email', { type: 'email', required: true, auto: 'email' }) +
    text('phone', 'Phone number', { type: 'tel', required: true, auto: 'tel', max: 30 }) +
    choices('contactMethod', 'How would you like me to contact you?', OPTIONS.contactMethod, 'radio') +
    `<label class="choice"><input type="checkbox" name="consent" aria-describedby="consent-error"> I agree to be contacted about this enquiry.</label>
     <p class="error" id="consent-error"></p>
     <p class="hint">Read the <a href="privacy.html" target="_blank">privacy notice (opens in a new tab)</a>.</p>` },
];

$('#steps').innerHTML = STEPS.map((s, i) =>
  `<div class="step" data-step="${i}" hidden><h2 tabindex="-1">${s.title}</h2>${s.html}</div>`).join('');

const MULTI = ['goals', 'pages', 'styles'];
function values() {
  const data = new FormData(form);
  const out = {};
  for (const key of new Set(data.keys())) out[key] = MULTI.includes(key) ? data.getAll(key) : data.get(key);
  out.consent = form.elements.consent.checked;
  return out;
}

// Keep answers if the page is refreshed. The consent box is never restored:
// the person has to tick it themselves.
function save() {
  const { consent, leave_blank, ...rest } = values();
  try { sessionStorage.setItem(KEY, JSON.stringify(rest)); } catch {}
}
function restore() {
  let saved = {};
  try { saved = JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch {}
  for (const el of form.elements) {
    if (!(el.name in saved)) continue;
    if (el.type === 'checkbox' || el.type === 'radio') el.checked = [].concat(saved[el.name]).includes(el.value);
    else el.value = saved[el.name];
  }
}

let current = 0;
function show(step, focus = true) {
  current = step;
  document.querySelectorAll('.step').forEach((el, i) => (el.hidden = i !== step));
  $('#count').textContent = `Question ${step + 1} of ${STEPS.length}`;
  $('#progress').value = step + 1;
  $('#back').hidden = step === 0;
  $('#next').textContent = step === STEPS.length - 1 ? 'Send and choose a time' : 'Next';
  $('#send-error').textContent = '';
  if (focus) {
    document.querySelector(`.step[data-step="${step}"] h2`).focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function setError(name, message) {
  const box = $(`#${name}-error`);
  if (box) box.textContent = message;
  form.querySelectorAll(`[name="${name}"]`).forEach((el) => el.setAttribute('aria-invalid', message ? 'true' : 'false'));
}

// Each rule gives back '' when the answer is fine, or the message to show.
const need = (ok, message) => (ok ? '' : message);
const RULES = {
  businessName: (v) => need(v.businessName?.trim(), 'Enter your business name'),
  businessType: (v) => need(v.businessType?.trim(), 'Enter the type of business'),
  goals: (v) => need(v.goals?.length, 'Choose at least one'),
  budget: (v) => need(v.budget, 'Choose a budget, or “Not sure yet”'),
  timing: (v) => need(v.timing, 'Choose when you need it'),
  name: (v) => need(v.name?.trim(), 'Enter your name'),
  email: (v) => need(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email?.trim() || ''), 'Enter an email address, like name@example.com'),
  phone: (v) => need(/^[+()\d\s-]+$/.test(v.phone || '') && v.phone.replace(/\D/g, '').length >= 10, 'Enter a phone number, including the area code'),
  contactMethod: (v) => need(v.contactMethod, 'Choose how I should contact you'),
  consent: (v) => need(v.consent, 'Tick the box so I can contact you'),
};

function validate(step) {
  const v = values();
  const stepEl = document.querySelector(`.step[data-step="${step}"]`);
  let first = null;
  for (const [name, rule] of Object.entries(RULES)) {
    const el = stepEl.querySelector(`[name="${name}"]`);
    if (!el) continue;
    const message = rule(v);
    setError(name, message);
    if (message && !first) first = el;
  }
  first?.focus();
  return !first;
}

function showCalendar(data, id) {
  form.hidden = true;
  $('#done').hidden = false;
  $('#done-title').focus();
  fetch('config.json').then((r) => r.json()).catch(() => ({})).then(({ calLink }) => {
    if (!calLink) {
      $('#done-title').textContent = 'Got it. Thank you';
      $('#done-text').textContent = 'I have your details and I’ll be in touch to arrange a 20-minute call.';
      return;
    }
    $('#done-text').textContent = 'Choose a 20-minute phone or video call. If no time suits you, don’t worry: I already have your details.';
    const url = new URL(calLink);
    url.searchParams.set('embed', 'true');
    url.searchParams.set('name', data.name);
    url.searchParams.set('email', data.email);
    url.searchParams.set('metadata[enquiryId]', id || '');
    const link = url.toString().replace('embed=true&', '');
    $('#calendar').innerHTML = `<iframe title="Booking calendar" src="${esc(url.toString())}"></iframe>
      <p><a href="${esc(link)}" target="_blank" rel="noopener">Open the calendar in a new tab</a></p>`;
  });
}

async function send() {
  const data = values();
  const button = $('#next');
  button.disabled = true;
  button.textContent = 'Sending…';
  try {
    const res = await fetch('/api/enquiry', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ...data, elapsed: Date.now() - startedAt }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(res.status === 429 ? 'Too many tries. Wait a minute, then send again.' : body.error);
    try { sessionStorage.removeItem(KEY); } catch {}
    showCalendar(data, body.id);
  } catch (err) {
    show(STEPS.length - 1, false);
    $('#send-error').textContent = err instanceof TypeError || !err.message
      ? 'Sorry, that didn’t send. Check your connection and try again. Your answers are still here.'
      : err.message;
  } finally {
    button.disabled = false;
  }
}

// Moving between questions also works with the phone's own back button.
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!validate(current)) return;
  save();
  if (current === STEPS.length - 1) return send();
  history.pushState({ step: current + 1 }, '');
  show(current + 1);
});
$('#back').addEventListener('click', () => history.back());
window.addEventListener('popstate', (e) => { if (!form.hidden) show(e.state?.step ?? 0); });
form.addEventListener('input', save);
form.addEventListener('change', (e) => e.target.name && setError(e.target.name, ''));

restore();
history.replaceState({ step: 0 }, '');
form.hidden = false;
show(0, false);
