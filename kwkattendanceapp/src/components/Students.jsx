import { useState } from 'react'
import { Collapse } from 'react-bootstrap'
import { programs, programOrder } from '../data/programs'
import { renameRosterStudent } from '../data/students'

function StudentRow({ name, programId, programName, students, editStudent, handleRemove }) {
const [editing, setEditing] = useState(false)
const [editedName, setEditedName] = useState(name)
const [saving, setSaving] = useState(false)
const [error, setError] = useState('')

async function handleSave(event) {
    event.preventDefault()
    if (saving) return
    setError('')
    try {
        renameRosterStudent(students, name, editedName)
    } catch (validationError) {
        setError(validationError.message)
        return
    }
    setSaving(true)
    try {
        await editStudent(programId, name, editedName)
        setEditing(false)
    } catch {
        setError('Unable to save the name. Check your connection and make sure the student still exists and the name is not already used.')
    } finally {
        setSaving(false)
    }
}

return (
<li className="list-group-item">
    {editing ? (
        <form onSubmit={handleSave} className="d-flex flex-column gap-2" aria-label={`Edit ${name}`}>
            <label className="form-label mb-0">
                Student name
                <input
                    type="text"
                    className="form-control mt-1"
                    value={editedName}
                    onChange={(event) => setEditedName(event.target.value)}
                    disabled={saving}
                    autoFocus
                    aria-invalid={Boolean(error)}
                />
            </label>
            {error && <p className="text-danger small mb-0" role="alert">{error}</p>}
            <div className="d-flex gap-2">
                <button type="submit" className="btn btn-sm btn-primary" disabled={saving} style={{ minHeight: '44px' }}>
                    {saving ? 'Saving…' : 'Save'}
                </button>
                <button type="button" className="btn btn-sm btn-outline-secondary" disabled={saving} style={{ minHeight: '44px' }} onClick={() => setEditing(false)}>
                    Cancel
                </button>
            </div>
        </form>
    ) : (
        <div className="d-flex justify-content-between align-items-center gap-2">
            <span className="text-break">{name}</span>
            <div className="d-flex gap-2 flex-shrink-0">
                <button type="button" className="btn btn-sm btn-outline-primary" style={{ minHeight: '44px' }} aria-label={`Edit ${name} in ${programName}`} onClick={() => {
                    setEditedName(name)
                    setError('')
                    setEditing(true)
                }}>Edit</button>
                <button type="button" className="btn btn-sm btn-outline-danger" style={{ minHeight: '44px' }} aria-label={`Remove ${name} from ${programName}`} onClick={() => handleRemove(name)}>Remove</button>
            </div>
        </div>
    )}
</li>
)
}

//in the students tab--> there is program, roaster, addStudent, removeStudent
function ProgramColumn({ programId, roster, addStudent, editStudent, removeStudent }) {
const [newName, setNewName] = useState('')
const [expanded, setExpanded] = useState(false)
const students = [...(roster[programId]?.students || [])].sort((a, b) =>
    a.localeCompare(b, 'en', { sensitivity: 'base' })
)
const programName = programs[programId]?.name || programId

function handleAdd(event) {
    event.preventDefault()
    addStudent(programId, newName)
    setNewName('')
}

function handleRemove(name) {
    if (window.confirm(`Remove ${name} from ${programName}? Past saved attendance keeps this name.`)) {
        removeStudent(programId, name)
    }
}

return (
<div className={`card students-column student-program${expanded ? ' is-expanded' : ''}`}>
    <h2 className="h6 mb-0">
        <button
            type="button"
            id={`program-toggle-${programId}`}
            className="student-program-toggle"
            aria-expanded={expanded}
            aria-controls={`program-roster-${programId}`}
            onClick={() => setExpanded((open) => !open)}
        >
            <span>
                <span className="d-block fw-semibold">{programName}</span>
                <span className="d-block text-muted small mt-1">{students.length} students</span>
            </span>
            <span className="student-program-chevron" aria-hidden="true">⌄</span>
        </button>
    </h2>
    <Collapse in={expanded}>
    <div id={`program-roster-${programId}`} role="region" aria-labelledby={`program-toggle-${programId}`}>
    <ul className="list-group list-group-flush">
    {students.length === 0 && (
        <li className="list-group-item text-muted">No students yet.</li>
    )}
    {students.map((name) => (
        <StudentRow key={name} name={name} programId={programId} programName={programName} students={students} editStudent={editStudent} handleRemove={handleRemove} />
    ))}
    </ul>
    <div className="card-body">
    <form className="d-flex flex-column gap-2" onSubmit={handleAdd}>
        <label htmlFor={`add-${programId}`} className="form-label mb-0">Add student</label>
        <input
        id={`add-${programId}`}
        type="text"
        className="form-control"
        placeholder="New student name"
        value={newName}
        onChange={(event) => setNewName(event.target.value)}
        />
        <button type="submit" className="btn btn-primary" style={{ minHeight: '44px' }}>
        Add
        </button>
    </form>
    </div>
    </div>
    </Collapse>
</div>
)
}

function Students({ roster, addStudent, editStudent, removeStudent }) {
return (
<section className="container-fluid py-4 text-start">
    <h1 className="h3">Manage Students</h1>
    <p className="text-muted">
    Add, edit, or remove students per program. Changes apply to future classes. Past saved
    attendance keeps the names it was saved with.
    </p>
    <p className="text-muted small mt-2 mb-3">Select a program to view or manage its students.</p>
    <div className="students-columns d-flex flex-column flex-lg-row flex-lg-wrap align-items-start gap-3 pb-3">
    {programOrder.map((programId) => (
        <ProgramColumn
        key={programId}
        programId={programId}
        roster={roster}
        addStudent={addStudent}
        editStudent={editStudent}
        removeStudent={removeStudent}
        />
    ))}
    </div>
</section>
)
}

export default Students
