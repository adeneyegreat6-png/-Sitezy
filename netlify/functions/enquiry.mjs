// Receives the form: checks it, saves it, emails Great and the customer.
import { db, sendMail, notifyAddress, readEnquiry, brief, confirmation, json } from '../lib/core.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Not allowed' });
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(req.url).host) return json(403, { error: 'Not allowed' });

  let input;
  try {
    const raw = await req.text();
    if (raw.length > 20000) return json(413, { error: 'That is too long.' });
    input = JSON.parse(raw);
  } catch {
    return json(400, { error: 'Sorry, that didn’t send. Please try again.' });
  }
  // Spam traps: a hidden box that people never see, and filling the form impossibly fast.
  if (input?.leave_blank || !(input?.elapsed >= 5000)) return json(400, { error: 'Sorry, that didn’t send. Wait a few seconds and try again.' });

  const { row, error } = readEnquiry(input);
  if (error) return json(400, { error });

  let id = null;
  try {
    [{ id }] = await db('enquiries', { method: 'POST', body: row });
  } catch (err) {
    console.error('Could not save enquiry:', err.message);
  }

  // Even if saving failed, the email below means the enquiry is not lost.
  const status = id
    ? 'New enquiry. No call booked yet.'
    : 'New enquiry. WARNING: it could NOT be saved in Supabase, so keep this email.';
  let told = false;
  try {
    await sendMail({ to: notifyAddress(), replyTo: row.email, subject: `New enquiry: ${row.business_name}`, ...brief(row, status) });
    told = true;
  } catch (err) {
    console.error('Could not email the brief:', err.message);
  }

  if (!id && !told) return json(502, { error: 'Sorry, something went wrong at my end. Please try again in a few minutes.' });

  try {
    await sendMail(confirmation(row, id));
  } catch (err) {
    console.error('Could not email the confirmation:', err.message);
  }
  return json(200, { ok: true, id });
};

// Spam protection: at most 5 sends a minute from one visitor.
export const config = {
  path: '/api/enquiry',
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ['ip', 'domain'] },
};
