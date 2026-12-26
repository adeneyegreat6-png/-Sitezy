// Shared server code: checking the form, saving to Supabase, sending email.
// No passwords or keys are written here. They come from Netlify's
// environment variables.
import nodemailer from 'nodemailer';
import config from '../../site/config.json' with { type: 'json' };
import { OPTIONS } from '../../site/js/options.mjs';

export const calLink = config.calLink;

function env(name) {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

export async function db(path, { method = 'GET', body } = {}) {
  const key = env('SUPABASE_SECRET_KEY');
  const headers = { apikey: key, 'content-type': 'application/json', prefer: 'return=representation' };
  if (key.startsWith('eyJ')) headers.authorization = `Bearer ${key}`; // older style of key
  const res = await fetch(`${env('SUPABASE_URL')}/rest/v1/${path}`, {
    method, headers, body: body && JSON.stringify(body), signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text()}`);
  return res.json();
}

export async function sendMail({ to, subject, text, html, replyTo }) {
  // Gmail unless SMTP_HOST is set (used for testing).
  const user = env('GMAIL_USER');
  const transport = nodemailer.createTransport(process.env.SMTP_HOST
    ? { host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT), secure: false }
    : { service: 'gmail', auth: { user, pass: env('GMAIL_APP_PASSWORD') } });
  await transport.sendMail({ from: { name: 'Sitezy', address: user }, to, subject, text, html, replyTo });
}

export const notifyAddress = () => process.env.NOTIFY_EMAIL || env('GMAIL_USER');

export const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const clean = (v, max) => (typeof v === 'string' ? v.replace(/\r/g, '').trim().slice(0, max) : '');
const oneLine = (v, max) => clean(v, max).replace(/\s+/g, ' ');
const pickMany = (v, allowed) => (Array.isArray(v) ? allowed.filter((a) => v.includes(a)) : []);
const pickOne = (v, allowed) => (allowed.includes(v) ? v : '');

// Returns the row to save, or a message saying what is wrong.
export function readEnquiry(input) {
  const row = {
    business_name: oneLine(input.businessName, 200),
    business_type: oneLine(input.businessType, 200),
    current_link: oneLine(input.currentLink, 300),
    goals: pickMany(input.goals, OPTIONS.goals),
    pages: pickMany(input.pages, OPTIONS.pages),
    other_pages: clean(input.otherPages, 500),
    styles: pickMany(input.styles, OPTIONS.styles.map((s) => s.value)),
    liked_sites: clean(input.likedSites, 1000),
    budget: pickOne(input.budget, OPTIONS.budget),
    timing: pickOne(input.timing, OPTIONS.timing),
    name: oneLine(input.name, 200),
    email: oneLine(input.email, 200).toLowerCase(),
    phone: oneLine(input.phone, 30),
    contact_method: pickOne(input.contactMethod, OPTIONS.contactMethod),
    consent: input.consent === true,
    consent_at: new Date().toISOString(),
  };
  if (!row.consent) return { error: 'Tick the box to agree to be contacted.' };
  const missing = ['business_name', 'business_type', 'budget', 'timing', 'name', 'contact_method'].some((k) => !row[k]);
  if (missing || !row.goals.length) return { error: 'Some answers are missing. Go back and check each question.' };
  if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(row.email)) return { error: 'Check your email address.' };
  if (row.phone.replace(/\D/g, '').length < 10) return { error: 'Check your phone number.' };
  return { row };
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export const ukTime = (iso) => new Intl.DateTimeFormat('en-GB', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Europe/London' }).format(new Date(iso));

// The one-page brief emailed to Great.
export function brief(row, status) {
  const list = (a) => a?.join(', ');
  const sections = [
    ['Contact', [['Name', row.name], ['Phone', row.phone], ['Email', row.email], ['Prefers', row.contact_method]]],
    ['Business', [['Name', row.business_name], ['Type', row.business_type], ['Online now', row.current_link]]],
    ['What they want', [['Goals', list(row.goals)], ['Pages and features', list(row.pages)], ['Anything else', row.other_pages]]],
    ['Look', [['Styles', list(row.styles)], ['Websites they like', row.liked_sites]]],
    ['Money and time', [['Budget', row.budget], ['Needed', row.timing]]],
  ];
  const text = [status, ...sections.map(([h, rows]) => `\n${h.toUpperCase()}\n` + rows.map(([k, v]) => `${k}: ${v || '-'}`).join('\n'))].join('\n');
  const html = `<div style="font-family:Arial,sans-serif;color:#16232E;max-width:36rem">
    <p style="background:#E8F1F5;padding:12px;font-weight:bold">${esc(status)}</p>
    ${sections.map(([h, rows]) => `<h2 style="font-size:16px;border-bottom:2px solid #16232E;margin:18px 0 6px">${h}</h2>
      <table style="border-collapse:collapse;width:100%">${rows.map(([k, v]) =>
        `<tr><td style="vertical-align:top;width:35%;padding:3px 0"><b>${k}</b></td><td style="white-space:pre-wrap;padding:3px 0">${esc(v || '-')}</td></tr>`).join('')}</table>`).join('')}
  </div>`;
  return { text, html };
}

// The confirmation sent to the customer. It repeats nothing they typed except
// their first name, so the form is not much use to a spammer.
export function confirmation(row, id) {
  const first = row.name.split(' ')[0].replace(/[^\p{L}'-]/gu, '').slice(0, 30) || 'there';
  let booking = 'I’ll be in touch to arrange a 20-minute call.';
  if (calLink) {
    const url = new URL(calLink);
    if (id) url.searchParams.set('metadata[enquiryId]', id);
    booking = `If you haven’t booked your 20-minute call yet, you can do it here:\n${url}`;
  }
  return {
    to: row.email,
    replyTo: notifyAddress(),
    subject: 'I’ve got your details',
    text: `Hello ${first},\n\nThank you. I’ve got the details of your enquiry.\n\n${booking}\n\nYour homepage preview is free. You only pay if you like it and want to go ahead.\n\nGreat\nSitezy, Gloucester\n\nIf you didn’t send an enquiry, you can ignore this email or reply to ask me to delete it.`,
  };
}
