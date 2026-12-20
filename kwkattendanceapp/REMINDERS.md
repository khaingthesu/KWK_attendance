# Daily Kicksite email reminder

Status: implemented locally; **not active until the setup below is completed**.

Recipient: **info@kenwakan.com**. Schedule: every day at **8:30 PM America/New_York**, including weekends and daylight saving changes.

The email says “Hey Khaing, reminder to do today's attendance!” and links to this app's Reports page. It is an unconditional reminder; it does not check whether attendance has already been copied. No student data is emailed. The page does not need to be open.

## Outlook alternative without DNS setup

The recipient uses Outlook / Microsoft 365 and does not have DNS access. The Resend implementation below remains inactive. A scheduled Power Automate cloud flow using the Office 365 Outlook standard connector can send the reminder through an existing Microsoft 365 account instead. This requires no app deployment or Resend setup. Availability at no extra cost depends on the account's Microsoft 365 license and organization policies.

In https://make.powerautomate.com/, create a scheduled cloud flow with recurrence every 1 day, time zone Eastern Time (US & Canada), hour 20, minute 30. Add Office 365 Outlook → Send an email (V2), recipient `info@kenwakan.com`, subject `Attendance reminder`, and body `Hey Khaing, reminder to do today's attendance!`. Save and test. This flow has not been created or activated by the app code.

Microsoft instructions: https://learn.microsoft.com/en-us/power-automate/run-scheduled-tasks

## Free-tier services

- Resend Free sends the email. One daily reminder is about 31 emails/month, within its published free sending allowance: https://resend.com/pricing
- cron-job.org Free calls the app at the scheduled time: https://cron-job.org/en/
- The endpoint runs on the app's existing Vercel deployment. This does not enable Firebase billing or add a paid Vercel cron job. Existing hosting plan terms and quotas still apply; Vercel Hobby is for personal, non-commercial use: https://vercel.com/docs/plans/hobby

Scheduling targets 8:30 PM; provider delays can affect when the email reaches the inbox. No paid services or upgrades are automatically enabled by this code.

## 1. Configure email delivery

Create a Resend Free account and verify a sending domain you control. A sending subdomain can keep this separate from the existing mailbox configuration. Follow Resend's DNS instructions, leaving the existing mailbox's MX records in place. Create an API key with sending permission.

In the Vercel project's **Settings → Environment Variables**, add these variables for **Production**:

| Variable | Value |
| --- | --- |
| `RESEND_API_KEY` | The Resend sending API key |
| `REMINDER_SECRET` | A long random secret shared only with the scheduler |
| `REMINDER_FROM` | An address on your verified sending domain, e.g. `Ken Wa Kan <reminders@YOUR_VERIFIED_DOMAIN>` |
| `ATTENDANCE_APP_URL` | The production app's URL starting with `https://` |

Generate a secret locally using `openssl rand -hex 32`. Store it directly in Vercel and the scheduler, not in source code or chat. These variables must **never** have a `VITE_` prefix; they are server credentials. `.env.example` lists the required names. For local use, store values in the ignored `.env.local` file. `vite dev` does not serve the API; use `vercel dev` for a local integration check.

Resend's `onboarding@resend.dev` sender can only send test mail to the account owner's email. It is not a substitute for a verified production sender. See https://resend.com/docs/knowledge-base/403-error-resend-dev-domain.

## 2. Deploy the app

Deploy the changes to the existing Vercel project after setting the production environment variables. The function is `POST /api/attendance-reminder`. The Vercel routing configuration lets API functions and static assets resolve before the React page fallback.

## 3. Create the daily job

Create a free account at https://console.cron-job.org/ and add one job:

| Setting | Value |
| --- | --- |
| Title | Ken Wa Kan — Kicksite attendance reminder |
| URL | `https://YOUR_APP_DOMAIN/api/attendance-reminder` |
| Schedule | Every day, hour **20**, minute **30** |
| Time zone | **America/New_York** |
| Request method (advanced settings) | **POST** |
| Header (advanced settings) | `Authorization: Bearer YOUR_REMINDER_SECRET` |
| Request body | Empty |
| Timeout | 30 seconds |

Use the exact same secret as Vercel's `REMINDER_SECRET`. Keep the job disabled until the test below succeeds, then enable it. Check the next execution preview shows 8:30 PM New York time. Do not use a fixed UTC offset, since that will shift the local time in summer.

Enable job failure notifications so missed reminders are visible. If Vercel deployment protection blocks the external scheduler, use a production endpoint that permits it or configure Vercel's scoped automation bypass; the function's own secret is still required.

## 4. Test and activate

Use the scheduler's **Test run** once. This sends a real email to info@kenwakan.com. Expect HTTP 200 and `Email accepted for delivery.` Check the inbox/spam folder and Resend delivery status, then enable the daily job.

The endpoint uses Resend's 24-hour idempotency window with a key based on the New York calendar date. Retries on that day reuse the exact message and key. A successful manual test counts as that day's reminder, so the evening job will not send a second copy. Avoid changing the sender or app URL between same-day retries, since Resend rejects a changed payload with the same key.

| Status | Meaning |
| --- | --- |
| 401 | The scheduler's Authorization header is missing or incorrect |
| 405 | The scheduler must use POST |
| 503 | A required server environment variable is missing or the app URL is invalid |
| 502 | Email provider failed, timed out, or rejected the request; check Resend, then retry |
| 200 | Resend accepted the message; inbox delivery still depends on the mail provider |

To stop reminders, disable the job in cron-job.org. Rotate `REMINDER_SECRET` in both services if it is exposed. No Firebase rules, attendance records, or browser settings are involved.

## Local verification

```sh
node --test tests/attendance-reminder.test.mjs
npm run lint
npm run build
```

Tests use a fake email provider and send no emails. They cover unauthorized requests, incomplete configuration, winter/summer dates, retry keys, and email failures. A live delivery test still requires configured accounts and deployment.
