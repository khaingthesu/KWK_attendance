import test from 'node:test'
import assert from 'node:assert/strict'
import { announcementsByProgram } from '../src/data/announcements.js'
import { programOrder } from '../src/data/programs.js'

const today = '2026-12-19'
const notice = { id: 'notice', text: 'Winter deal', startDate: today, programIds: [programOrder[0], programOrder[1]], ticketDetails: '$99', includedItems: 'Gi' }

test('groups a notice under each selected program and preserves its details', () => {
    const groups = announcementsByProgram([notice], today)
    assert.deepEqual(groups.map((group) => group.id), notice.programIds)
    assert.equal(groups[0].announcements[0].includedItems, 'Gi')
})

test('includes both date boundaries and open-ended notices; excludes inactive notices', () => {
    const items = [notice, { ...notice, id: 'last-day', endDate: today },
        { ...notice, id: 'future', startDate: '2026-12-20' },
        { ...notice, id: 'expired', endDate: '2026-12-18' },
        { ...notice, id: 'complete', completed: true }]
    assert.deepEqual(announcementsByProgram(items, today)[0].announcements.map((item) => item.id), ['last-day', 'notice'])
    assert.deepEqual(announcementsByProgram([{ ...notice, completed: true }], today), [])
    assert.equal(announcementsByProgram([{ ...notice, completed: false }], today).length, 2)
})

test('supports legacy single-program and all-program records', () => {
    assert.equal(announcementsByProgram([{ ...notice, programIds: undefined, programId: 'all' }], today).length, programOrder.length)
    assert.equal(announcementsByProgram([{ ...notice, programIds: undefined, programId: programOrder[0] }], today)[0].id, programOrder[0])
})


test('supports the two broad audiences without duplicating an announcement within an audience', () => {
    const groups = announcementsByProgram([{ ...notice, programIds: ['junior-programs', 'adult-teen-class', 'junior-programs'] }], today)
    assert.deepEqual(groups.map((group) => group.name), ['Junior Programs', 'Adult/Teen Class'])
    assert.ok(groups.every((group) => group.announcements.length === 1))
})
