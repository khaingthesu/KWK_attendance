export function renameRosterStudent(students, oldName, newName) {
    const trimmed = newName.trim()
    if (!trimmed) throw new Error('Enter a student name.')
    if (!students.includes(oldName)) {
        throw new Error('This student is no longer in the roster. Refresh and try again.')
    }
    if (students.some((name) => name !== oldName && name.toLocaleLowerCase('en-US') === trimmed.toLocaleLowerCase('en-US'))) {
        throw new Error('Another student in this program already has that name.')
    }
    return students.map((name) => name === oldName ? trimmed : name)
}
