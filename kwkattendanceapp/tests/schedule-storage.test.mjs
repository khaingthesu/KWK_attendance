import assert from 'node:assert/strict'
import test from 'node:test'
import { writeScheduleDay, scheduleErrorMessage } from '../src/data/schedule-storage.js'
import { seedSchedule } from '../src/data/schedule.js'

function store(initial) {
    let data = initial
    return {
        get data() { return data },
        async get() { return { exists: () => data !== undefined, data: () => data } },
        set(ref, value, options) { data = options.merge ? { ...data, ...value } : value },
    }
}

test('adding uses persisted classes, preserves metadata, and survives another read', async () => {
    const existing = { id: 'other-session', time: '5:00 PM', label: 'Existing' }
    const added = { id: 'new', time: '4:00 PM', label: 'New' }
    const transaction = store({ weekday: 'monday', classes: [existing], extra: 'preserved' })
    await writeScheduleDay(transaction, 'monday', 'monday', classes => [...classes, added])
    assert.deepEqual((await transaction.get()).data().classes, [added, existing])
    assert.equal(transaction.data.extra, 'preserved')
    await writeScheduleDay(transaction, 'monday', 'monday')
    assert.deepEqual(transaction.data.classes, [added, existing])
})

test('initialization seeds missing days but preserves an intentionally empty day', async () => {
    const transaction = store()
    await writeScheduleDay(transaction, 'monday', 'monday')
    assert.deepEqual(transaction.data.classes, seedSchedule.monday)
    await writeScheduleDay(transaction, 'monday', 'monday', () => [])
    await writeScheduleDay(transaction, 'monday', 'monday')
    assert.deepEqual(transaction.data.classes, [])
})

test('adding before initialization retains defaults and cannot be overwritten by seeding', async () => {
    const transaction = store()
    const added = { id: 'new', time: '11:00 PM' }
    await writeScheduleDay(transaction, 'monday', 'monday', classes => [...classes, added])
    await writeScheduleDay(transaction, 'monday', 'monday')
    assert.equal(transaction.data.classes.length, seedSchedule.monday.length + 1)
    assert.ok(transaction.data.classes.some(cls => cls.id === 'new'))
})

test('failed reads reject without writing and permission errors are actionable', async () => {
    const error = Object.assign(new Error('denied'), { code: 'permission-denied' })
    await assert.rejects(writeScheduleDay({
        get: async () => { throw error },
        set: () => assert.fail('must not write after a failed read'),
    }, 'monday', 'monday', classes => classes), error)
    assert.match(scheduleErrorMessage(error), /deployed Firestore rules/)
})
