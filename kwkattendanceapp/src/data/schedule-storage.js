import { seedSchedule, sortClassesByTime } from './schedule.js'

// Use the transaction's current document, never a possibly stale React snapshot.
// With no change callback this only creates a missing day; it cannot reset edits.
export async function writeScheduleDay(transaction, reference, weekday, change) {
    const snapshot = await transaction.get(reference)
    if (!change && snapshot.exists()) return
    const current = snapshot.exists() ? (snapshot.data().classes || []) : seedSchedule[weekday]
    const classes = change ? sortClassesByTime(change(current)) : current
    transaction.set(reference, { weekday, classes }, { merge: true })
}

export function scheduleErrorMessage(error) {
    if (error?.code === 'permission-denied') {
        return 'Firebase denied access to the schedule. Check the deployed Firestore rules for signed-in users.'
    }
    if (error?.code === 'unauthenticated') {
        return 'Please sign in again to save schedule changes.'
    }
    return `Unable to load or save the schedule${error?.code ? ` (${error.code})` : ''}. Check your connection and try again.`
}
