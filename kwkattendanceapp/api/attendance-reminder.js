import { createHash, timingSafeEqual } from 'node:crypto'

const recipient = 'info@kenwakan.com'

function matchesSecret(actual, expected) {
    if (typeof actual !== 'string') return false
    const hash = (value) => createHash('sha256').update(value).digest()
    return timingSafeEqual(hash(actual), hash(`Bearer ${expected}`))
}

// Dependencies are injectable so tests never send real emails.
export function createReminderHandler({ env = process.env, fetchEmail = fetch, now = () => new Date() } = {}) {
    return async function attendanceReminder(req, res) {
        res.setHeader('Cache-Control', 'no-store')
        if (req.method !== 'POST') {
            res.setHeader('Allow', 'POST')
            return res.status(405).json({ error: 'Method not allowed.' })
        }
        if (!env.REMINDER_SECRET) {
            return res.status(503).json({ error: 'Reminder is not configured.' })
        }
        if (!matchesSecret(req.headers.authorization, env.REMINDER_SECRET)) {
            return res.status(401).json({ error: 'Unauthorized.' })
        }

        let reportsUrl
        try {
            if (!env.RESEND_API_KEY || !env.REMINDER_FROM || !env.ATTENDANCE_APP_URL) throw new Error()
            const appUrl = new URL(env.ATTENDANCE_APP_URL)
            if (appUrl.protocol !== 'https:' || appUrl.username || appUrl.password) throw new Error()
            reportsUrl = new URL('/reports', appUrl).href
        } catch {
            return res.status(503).json({ error: 'Reminder is not configured.' })
        }

        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
        }).formatToParts(now())
        const part = (type) => parts.find((value) => value.type === type).value
        const date = `${part('year')}-${part('month')}-${part('day')}`

        try {
            const response = await fetchEmail('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${env.RESEND_API_KEY}`,
                    'Content-Type': 'application/json',
                    // Same daily payload/key makes concurrent calls and retries safe
                    // within Resend's 24-hour idempotency window.
                    'Idempotency-Key': `kicksite-attendance/${date}`,
                },
                body: JSON.stringify({
                    from: env.REMINDER_FROM,
                    to: [recipient],
                    subject: `Today's attendance reminder — ${date}`,
                    text: `Hey Khaing, reminder to do today's attendance!\n\nOpen attendance reports: ${reportsUrl}`,
                }),
                signal: AbortSignal.timeout(10_000),
            })
            if (!response.ok) throw new Error()
            const result = await response.json()
            if (!result.id) throw new Error()
            return res.status(200).json({ ok: true, message: 'Email accepted for delivery.' })
        } catch {
            // Do not expose provider responses, API keys, or email addresses.
            return res.status(502).json({ error: 'Email could not be sent. Retry this job.' })
        }
    }
}

export default createReminderHandler()
