// Cal.com calls this when someone books, moves or cancels a call.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { db, sendMail, notifyAddress, brief, ukTime, json } from '../lib/core.mjs';

export default async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'Not allowed' });
  const secret = process.env.CAL_WEBHOOK_SECRET;
  const raw = await req.text();
  const sent = Buffer.from(req.headers.get('x-cal-signature-256') || '');
  const expected = Buffer.from(createHmac('sha256', secret || '').update(raw).digest('hex'));
  // Without the right signature anyone could fake a booking.
  if (!secret || sent.length !== expected.length || !timingSafeEqual(sent, expected)) return json(401, { error: 'Bad signature' });

  const { triggerEvent, payload = {} } = JSON.parse(raw);
  if (!['BOOKING_CREATED', 'BOOKING_RESCHEDULED', 'BOOKING_CANCELLED'].includes(triggerEvent)) return json(200, { ignored: true });

  const id = payload.metadata?.enquiryId;
  const email = payload.attendees?.[0]?.email?.toLowerCase();
  let row;
  if (/^[0-9a-f-]{36}$/i.test(id || '')) [row] = await db(`enquiries?id=eq.${id}`);
  if (!row && email) [row] = await db(`enquiries?email=eq.${encodeURIComponent(email)}&order=created_at.desc&limit=1`);
  if (!row) return json(200, { matched: false });

  const cancelled = triggerEvent === 'BOOKING_CANCELLED';
  await db(`enquiries?id=eq.${row.id}`, {
    method: 'PATCH',
    body: cancelled
      ? { call_booked_at: null, call_time: null }
      : { call_booked_at: new Date().toISOString(), call_time: payload.startTime },
  });
  const word = { BOOKING_CREATED: 'Call booked', BOOKING_RESCHEDULED: 'Call moved', BOOKING_CANCELLED: 'Call cancelled' }[triggerEvent];
  const when = payload.startTime ? ukTime(payload.startTime) : '';
  await sendMail({
    to: notifyAddress(), replyTo: row.email,
    subject: `${word}: ${row.business_name}`,
    ...brief(row, `${word}${when ? `: ${when} (UK time)` : ''}.`),
  });
  return json(200, { matched: true });
};

export const config = { path: '/api/cal-webhook' };
