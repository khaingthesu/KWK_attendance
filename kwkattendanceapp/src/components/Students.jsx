import { useState } from 'react'
import { Collapse } from 'react-bootstrap'
import { programs, programOrder } from '../data/programs'

//in the students tab--> there is program, roaster, addStudent, removeStudent
function ProgramColumn({ programId, roster, addStudent, removeStudent }) {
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
        <li key={name} className="list-group-item d-flex justify-content-between align-items-center gap-2">
        <span>{name}</span>
        <button
            type="button"
            className="btn btn-sm btn-outline-danger"
            style={{ minHeight: '36px' }}
            aria-label={`Remove ${name} from ${programName}`}
            onClick={() => handleRemove(name)}
        >
            Remove
        </button>
        </li>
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

function Students({ roster, addStudent, removeStudent }) {
return (
<section className="container-fluid py-4 text-start">
    <h1 className="h3">Manage Students</h1>
    <p className="text-muted">
    Add or remove students per program. Changes apply to future classes. Past saved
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
        removeStudent={removeStudent}
        />
    ))}
    </div>
</section>
)
}

export default Students
