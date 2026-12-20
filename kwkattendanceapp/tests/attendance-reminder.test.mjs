import assert from 'node:assert/strict'
import test from 'node:test'
import { createReminderHandler } from '../api/attendance-reminder.js'

function setup({ env = {}, time = '2026-12-16T01:30:00Z', fetchEmail } = {}) {
    const calls = []
    const handler = createReminderHandler({
        env: {
            RESEND_API_KEY: 'test-key', REMINDER_SECRET: 'test-secret',
            REMINDER_FROM: 'reminder@example.com', ATTENDANCE_APP_URL: 'https://attendance.example.com',
            ...env,
        },
        now: () => new Date(time),
        fetchEmail: async (...args) => {
            calls.push(args)
            return fetchEmail ? fetchEmail(...args) : { ok: true, json: async () => ({ id: 'email-id' }) }
        },
    })
    async function request(overrides = {}) {
        const response = {
            headers: {},
            setHeader(key, value) { this.headers[key] = value },
            status(code) { this.code = code; return this },
            json(body) { this.body = body; return this },
        }
        await handler({ method: 'POST', headers: { authorization: 'Bearer test-secret' }, ...overrides }, response)
        return response
    }
    return { calls, request }
}

test('unauthenticated and non-POST requests never send an email', async () => {
    const { calls, request } = setup()
    assert.equal((await request({ headers: {} })).code, 401)
    assert.equal((await request({ headers: { authorization: 'Bearer wrong' } })).code, 401)
    const result = await request({ method: 'GET' })
    assert.equal(result.code, 405)
    assert.equal(result.headers.Allow, 'POST')
    assert.equal(calls.length, 0)
})

test('missing or invalid configuration fails closed', async () => {
    for (const env of [
        { REMINDER_SECRET: '' }, { RESEND_API_KEY: '' }, { REMINDER_FROM: '' },
        { ATTENDANCE_APP_URL: '' }, { ATTENDANCE_APP_URL: 'http://example.com' },
        { ATTENDANCE_APP_URL: 'https://user:password@example.com' },
    ]) {
        const { calls, request } = setup({ env })
        assert.equal((await request()).code, 503)
        assert.equal(calls.length, 0)
    }
})

test('winter and summer reminders use the New York date, not the UTC date', async () => {
    for (const [time, date] of [
        ['2026-12-16T01:30:00Z', '2026-12-15'],
        ['2026-07-16T00:30:00Z', '2026-07-15'],
        ['2026-03-09T00:30:00Z', '2026-03-08'],
        ['2026-11-02T01:30:00Z', '2026-11-01'],
    ]) {
        const { calls, request } = setup({ time })
        const result = await request()
        assert.equal(result.code, 200)
        assert.equal(result.headers['Cache-Control'], 'no-store')
        const [url, options] = calls[0]
        assert.equal(url, 'https://api.resend.com/emails')
        assert.equal(options.headers['Idempotency-Key'], `kicksite-attendance/${date}`)
        const email = JSON.parse(options.body)
        assert.deepEqual(email.to, ['info@kenwakan.com'])
        assert.ok(email.subject.includes(date))
        assert.ok(email.text.includes('https://attendance.example.com/reports'))
        assert.ok(email.text.startsWith("Hey Khaing, reminder to do today's attendance!"))
    }
})

test('retries use identical payload and idempotency key', async () => {
    const { calls, request } = setup()
    await Promise.all([request(), request()])
    assert.equal(calls[0][1].body, calls[1][1].body)
    assert.equal(calls[0][1].headers['Idempotency-Key'], calls[1][1].headers['Idempotency-Key'])
})

test('provider rejection, timeout, and malformed response do not report success or leak details', async () => {
    for (const fetchEmail of [
        async () => ({ ok: false }),
        async () => { throw new Error('private provider details') },
        async () => ({ ok: true, json: async () => ({}) }),
    ]) {
        const { request } = setup({ fetchEmail })
        const result = await request()
        assert.equal(result.code, 502)
        assert.deepEqual(result.body, { error: 'Email could not be sent. Retry this job.' })
    }
})
