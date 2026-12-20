import assert from 'node:assert/strict'
import test from 'node:test'
import { renameRosterStudent } from '../src/data/students.js'

test('renaming trims the name and preserves other students and historical arrays', () => {
    const roster = ['Alice', 'Bob', 'Carla']
    const savedAttendance = roster
    assert.deepEqual(renameRosterStudent(roster, 'Bob', '  Bobby  '), ['Alice', 'Bobby', 'Carla'])
    assert.deepEqual(savedAttendance, ['Alice', 'Bob', 'Carla'])
})

test('blank, duplicate, and stale names cannot replace a roster student', () => {
    assert.throws(() => renameRosterStudent(['Alice', 'Bob'], 'Bob', '  '), /Enter a student name/)
    assert.throws(() => renameRosterStudent(['Alice', 'Bob'], 'Bob', ' alice '), /already has that name/)
    assert.throws(() => renameRosterStudent(['Alice'], 'Bob', 'Bobby'), /no longer in the roster/)
})

test('unchanged names and capitalization corrections are allowed', () => {
    assert.deepEqual(renameRosterStudent(['Alice'], 'Alice', 'Alice'), ['Alice'])
    assert.deepEqual(renameRosterStudent(['alice'], 'alice', 'Alice'), ['Alice'])
})
