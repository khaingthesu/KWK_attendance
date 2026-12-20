import test from 'node:test'
import assert from 'node:assert/strict'
import { dismissAnnouncements, wasDismissed, resetAnnouncementDismissals } from '../src/data/announcement-dismissals.js'

test('logout clears all instructor dismissals but preserves unrelated browser data', () => {
    const data = new Map([['unrelated', 'keep']])
    globalThis.window = { localStorage: {
        get length() { return data.size },
        key: (index) => [...data.keys()][index],
        getItem: (key) => data.get(key),
        setItem: (key, value) => data.set(key, value),
        removeItem: (key) => data.delete(key),
    } }
    try {
        const first = 'attendance-announcements:["2026-12-19","Instructor A"]'
        const second = 'attendance-announcements:["2026-12-19","Instructor B"]'
        dismissAnnouncements(first)
        assert.equal(wasDismissed(first), true)
        assert.equal(wasDismissed(second), false)
        dismissAnnouncements(second)
        resetAnnouncementDismissals()
        assert.equal(wasDismissed(first), false)
        assert.equal(wasDismissed(second), false)
        assert.deepEqual([...data], [['unrelated', 'keep']])
    } finally {
        delete globalThis.window
    }
})
