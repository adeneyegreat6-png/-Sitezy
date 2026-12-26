# Putting Sitezy online

Do these in order. You don't need to write any code except step 3, where you paste one link.

**Golden rule:** passwords and "secret" keys go **only** into Netlify (step 4). Never into a file, a chat or GitHub.

## 1. Supabase (stores the enquiries)
1. Make a free account at supabase.com and create a **New project**. For region choose **London**.
2. Open **SQL Editor**, paste everything from `supabase/schema.sql`, and press **Run**.
3. Keep two things for step 4: the **Project URL**, and a **secret key** (Project Settings, then API Keys). The secret key starts `sb_secret_`.

## 2. Gmail (sends the emails)
1. In your Google account, turn on **2-Step Verification**.
2. Go to myaccount.google.com/apppasswords, create one called "Sitezy website" and copy the 16 characters.

## 3. Cal.com (the booking calendar)
1. Make a free account at cal.com and connect your **Google Calendar**. Check that it is set to look for clashes, and to add new bookings.
2. Under **Availability**, set the days and times you can take calls. Time zone: Europe/London.
3. Create an event type: **20 minutes**. For location, offer both **phone call** and **Google Meet**.
4. Copy the event's link. Put it between the quotes in `site/config.json`, like this:
   `{ "calLink": "https://cal.com/your-name/20min" }`

## 4. Netlify (puts the website online)
1. Make a free account at netlify.com. Choose to add a new project by **importing from GitHub**, and pick this repository.
2. Leave the build settings as they are (the `netlify.toml` file sets them) and deploy.
3. In the project's settings, find **Environment variables** and add:

| Name | What to paste |
|---|---|
| `SUPABASE_URL` | the Project URL from step 1 |
| `SUPABASE_SECRET_KEY` | the secret key from step 1 (mark as secret) |
| `GMAIL_USER` | your Gmail address |
| `GMAIL_APP_PASSWORD` | the 16 characters from step 2 (mark as secret) |
| `NOTIFY_EMAIL` | where enquiries should arrive (can be the same address) |
| `CAL_WEBHOOK_SECRET` | a long random phrase you make up (mark as secret) |

4. **Deploy again**, so the site picks them up.

## 5. Tell Cal.com to report bookings
In Cal.com go to **Settings**, **Developer**, **Webhooks**, and add one:
- Subscriber URL: `https://YOUR-SITE-ADDRESS/api/cal-webhook`
- Events: Booking created, Booking rescheduled, Booking cancelled
- Secret: the same phrase as `CAL_WEBHOOK_SECRET`

## 6. Test it for real, with made-up details
- [ ] Send the form using a second email address of your own.
- [ ] The brief arrives in your inbox. The confirmation arrives at the second address (check spam).
- [ ] Book a time. It appears in Google Calendar and you get a "Call booked" email.
- [ ] Add a busy event to Google Calendar. That time disappears from the booking page.
- [ ] Send the form again without booking. About an hour or two later you get "No call booked".
- [ ] Delete your test rows in Supabase (Table Editor).

## Before telling anyone about the site
- Answer every "Check" note in `site/privacy.html`.
- Replace the "To add" box on the home page (`site/index.html`) with your photo and your words.
