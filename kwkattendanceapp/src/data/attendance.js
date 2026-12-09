// Only resolve metadata from the exact date/class record supplied by the caller.
export function recordInstructor(draft, saved) {
    return (draft?.instructor || saved?.instructor || '').trim()
}

export function requireInstructor(name) {
    const instructor = (name || '').trim()
    if (!instructor) throw new Error('Select an instructor for each marked class before saving.')
    return instructor
}
