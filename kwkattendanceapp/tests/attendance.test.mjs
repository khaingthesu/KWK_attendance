import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { recordInstructor, requireInstructor } from '../src/data/attendance.js'

// Exercise the persistence handlers with an in-memory Firestore batch.
const source = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8')
const handlers = source.slice(source.indexOf('function setDraft('), source.indexOf('async function updateSavedAttendance('))
function setup(overrides = {}) {
    const state = {
        date: '2026-12-08', attendance: {}, draftMeta: {}, savedAttendance: {},
        schedule: { tue: [{ id: 'karate', label: 'Karate' }] }, ...overrides,
    }
    const writes = []
    const errors = []
    const env = {
        ...state, db: {}, recordInstructor, requireInstructor,
        parseKey: (key) => ({ date: key.split('/')[0], classId: key.split('/')[1] }),
        docIdFor: (key) => key.replace('/', '_'),
        weekdayIdFromDate: () => 'tue',
        doc: (_db, collection, id) => `${collection}/${id}`,
        setAuthError: (error) => errors.push(error),
        setAttendance: (update) => { state.attendance = update(state.attendance) },
        setDraftMeta: (update) => { state.draftMeta = update(state.draftMeta) },
        writeBatch: () => {
            const pending = []
            return {
                set: (path, data) => pending.push({ path, data }),
                delete: (path) => pending.push({ path, deleted: true }),
                commit: async () => { writes.push(pending) },
            }
        },
    }
    const api = new Function(...Object.keys(env), `${handlers}; return { setDraft, saveAttendance }`)(...Object.values(env))
    return { ...api, state, writes, errors }
}

test('blank instructor cannot erase an existing attendance record', () => {
    const key = '2026-12-08/karate'
    const app = setup({ savedAttendance: { [key]: { instructor: 'Sensei Diane' } } })
    app.setDraft(key, ['Student'], { instructor: '  ' })
    assert.equal(app.writes.length, 0)
    assert.equal(app.errors.length, 1)
    assert.equal(app.state.savedAttendance[key].instructor, 'Sensei Diane')
})

test('instructor corrections update draft and report in one batch for only that day', () => {
    const key = '2026-12-08/karate'
    const prior = '2026-12-01/karate'
    const app = setup({ savedAttendance: {
        [key]: { instructor: 'Sensei Diane' }, [prior]: { instructor: 'Sensei David' },
    } })
    app.setDraft(key, ['Student'], { instructor: 'Senpai Khaing' })
    assert.equal(app.writes.length, 1)
    assert.equal(app.writes[0].length, 2)
    for (const { path, data } of app.writes[0]) {
        assert.ok(path.endsWith('2026-12-08_karate'))
        assert.equal(data.instructor, 'Senpai Khaing')
    }
    assert.equal(app.state.savedAttendance[prior].instructor, 'Sensei David')
})

test('saving cannot borrow an instructor from the same class on another date', async () => {
    const app = setup({
        attendance: { '2026-12-08/karate': ['Student'] },
        draftMeta: { '2026-12-01/karate': { instructor: 'Sensei David' } },
    })
    assert.equal(await app.saveAttendance('karate'), false)
    assert.equal(app.writes.length, 0)
    assert.match(app.errors[0], /Select an instructor/)
})

test('each day saves the instructor recorded for its own class', async () => {
    const app = setup({
        attendance: { '2026-12-08/karate': ['Student'] },
        draftMeta: {
            '2026-12-08/karate': { instructor: 'Sensei Diane' },
            '2026-12-01/karate': { instructor: 'Sensei David' },
        },
    })
    assert.equal(await app.saveAttendance('karate'), true)
    assert.equal(app.writes[0][0].data.instructor, 'Sensei Diane')
})

test('saving attendance keeps notes separate for each class and date', async () => {
    const app = setup({
        schedule: { tue: [{ id: 'karate' }, { id: 'sparring' }] },
        attendance: { '2026-12-08/karate': ['Student'], '2026-12-08/sparring': ['Student'] },
        draftMeta: {
            '2026-12-08/karate': { instructor: 'Sensei Diane', note: 'Practice kata' },
            '2026-12-08/sparring': { instructor: 'Sensei David', note: 'Bring gloves' },
            '2026-12-01/karate': { instructor: 'Sensei Diane', note: 'Older note' },
        },
    })
    assert.equal(await app.saveAttendance('karate'), true)
    assert.equal(await app.saveAttendance('sparring'), true)
    assert.deepEqual(app.writes.flat().map(({ data }) => [data.classId, data.note]), [
        ['karate', 'Practice kata'], ['sparring', 'Bring gloves'],
    ])
})

test('changing attendance preserves notes, and clearing a note stays cleared', () => {
    const key = '2026-12-08/karate'
    const app = setup({ savedAttendance: { [key]: { instructor: 'Sensei Diane', note: 'Original note' } } })
    app.setDraft(key, ['Student'], { instructor: 'Sensei David' })
    assert.ok(app.writes[0].every(({ data }) => data.note === 'Original note'))
    app.setDraft(key, ['Student'], { instructor: 'Sensei David', note: '' })
    assert.ok(app.writes[1].every(({ data }) => data.note === ''))
})

test('saving one class ignores another class with no instructor', async () => {
    const app = setup({
        schedule: { tue: [{ id: 'karate' }, { id: 'sparring' }] },
        attendance: { '2026-12-08/karate': ['A'], '2026-12-08/sparring': ['B'] },
        draftMeta: { '2026-12-08/karate': { instructor: 'Sensei Diane' } },
    })
    assert.equal(await app.saveAttendance('karate'), true)
    assert.equal(app.writes.length, 1)
    assert.equal(app.writes[0].length, 1)
    assert.equal(app.writes[0][0].data.classId, 'karate')
    assert.equal(await app.saveAttendance('sparring'), false)
    assert.equal(app.writes.length, 1)
})

test('saving without a valid marked class writes nothing', async () => {
    const app = setup()
    for (const id of [undefined, 'unknown', 'karate']) {
        assert.equal(await app.saveAttendance(id), false)
    }
    assert.equal(app.writes.length, 0)
})

function savedEditorSetup({ exists = true, fail = false } = {}) {
    const writes = []
    const original = { date: '2026-12-08', classId: 'karate', students: ['Old'], note: 'Old note' }
    const handler = source.slice(source.indexOf('async function updateSavedAttendance('), source.indexOf('function undoPresent('))
    const env = {
        requireInstructor, db: {}, docIdFor: (key) => key.replace('/', '_'),
        doc: (_db, collection, id) => `${collection}/${id}`,
        runTransaction: async (_db, callback) => {
            if (fail) throw new Error('Offline')
            await callback({
                get: async () => ({ exists: () => exists, data: () => original }),
                update: (path, data) => writes.push({ path, data }),
                set: (path, data) => writes.push({ path, data }),
            })
        },
    }
    const update = new Function(...Object.keys(env), `${handler}; return updateSavedAttendance`)(...Object.values(env))
    return { update, writes }
}

const editedDetails = {
    classLabel: 'Karate', instructor: ' Sensei Diane ', assistant: 'Assistant',
    time: '10:00 AM', tag: 'ZOOM', note: '', students: [' Alice ', 'Bob', 'Alice', ''],
}

test('editing saved attendance synchronizes details and students with its draft', async () => {
    const { update, writes } = savedEditorSetup()
    await update('2026-12-08/karate', editedDetails)
    assert.deepEqual(writes.map(({ path }) => path), ['saved/2026-12-08_karate', 'drafts/2026-12-08_karate'])
    for (const { data } of writes) {
        assert.deepEqual(data.students, ['Alice', 'Bob'])
        assert.equal(data.instructor, 'Sensei Diane')
        assert.equal(data.assistant, 'Assistant')
        assert.equal(data.note, '')
        assert.equal(data.time, '10:00 AM')
    }
    assert.equal(writes[1].data.date, '2026-12-08')
    assert.equal(writes[1].data.classId, 'karate')
})

test('saved attendance can be corrected to zero students without deleting the record', async () => {
    const { update, writes } = savedEditorSetup()
    await update('2026-12-08/karate', { ...editedDetails, students: [] })
    assert.deepEqual(writes[0].data.students, [])
})

test('invalid edits and missing records do not write changes', async () => {
    for (const changes of [{ ...editedDetails, instructor: ' ' }, { ...editedDetails, classLabel: ' ' }]) {
        const { update, writes } = savedEditorSetup()
        await assert.rejects(update('2026-12-08/karate', changes))
        assert.equal(writes.length, 0)
    }
    const { update, writes } = savedEditorSetup({ exists: false })
    await assert.rejects(update('2026-12-08/karate', editedDetails), /no longer exists/)
    assert.equal(writes.length, 0)
})

test('save failures reach the editor so it can keep the form open for retry', async () => {
    const { update } = savedEditorSetup({ fail: true })
    await assert.rejects(update('2026-12-08/karate', editedDetails), /Offline/)
})
