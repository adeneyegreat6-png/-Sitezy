// Runs every hour: tells Great about people who sent the form but didn't book.
import { db, sendMail, notifyAddress, brief } from '../lib/core.mjs';

export default async () => {
  const hourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const rows = await db(`enquiries?call_booked_at=is.null&reminder_sent_at=is.null&created_at=lt.${hourAgo}&order=created_at&limit=20`);
  for (const row of rows) {
    await sendMail({
      to: notifyAddress(), replyTo: row.email,
      subject: `No call booked: ${row.business_name}`,
      ...brief(row, 'They sent the form over an hour ago and have not booked a call. Get in touch.'),
    });
    await db(`enquiries?id=eq.${row.id}`, { method: 'PATCH', body: { reminder_sent_at: new Date().toISOString() } });
  }
  return new Response(`Reminded about ${rows.length}`);
};

export const config = { schedule: '@hourly' };
