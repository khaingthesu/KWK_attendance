import { useState } from 'react'
import { Collapse } from 'react-bootstrap'
import { scheduleErrorMessage } from '../data/schedule-storage'
import { programOrder, programs } from '../data/programs'
import { TAG_OPTIONS, weekdayLabels, weekdayOrder } from '../data/schedule'

// Badge color for a class tag, consistent with the attendance page badges.
function tagBadgeClass(tag) {
    if (tag === 'ZOOM') return 'badge text-bg-info'
    if (tag === 'SPARRING') return 'badge text-bg-warning'
    if (tag === 'In Person') return 'badge text-bg-secondary'
    return ''
}

// One card per weekday. Lists that day's classes (remove with confirm) and an
// add form at the bottom. To change a class, remove and re-add it.
function WeekdayColumn({ weekday, classes, addScheduleClass, removeScheduleClass }) {
    const [expanded, setExpanded] = useState(false)
    const [showAddForm, setShowAddForm] = useState(false)
    const [label, setLabel] = useState('')
    const [time, setTime] = useState('')
    const [tag, setTag] = useState('')
    const [checkedPrograms, setCheckedPrograms] = useState([])
    const [fixedName, setFixedName] = useState('')
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    const [status, setStatus] = useState('')
    const weekdayName = weekdayLabels[weekday]

    function toggleProgram(programId) {
        setCheckedPrograms((current) =>
            current.includes(programId)
                ? current.filter((id) => id !== programId)
                : [...current, programId]
        )
    }

    async function handleAdd(event) {
        event.preventDefault()
        const trimmedLabel = label.trim()
        const trimmedTime = time.trim()
        const trimmedFixed = fixedName.trim()
        if (saving) return
        setError('')
        setStatus('')
        if (!trimmedLabel || !trimmedTime) {
            setError('Enter a class name and time.')
            return
        }
        if (checkedPrograms.length === 0 && !trimmedFixed) {
            setError('Select at least one program or enter a fixed student name.')
            return
        }
        setSaving(true)
        try {
            await addScheduleClass(weekday, {
                id: crypto.randomUUID(),
                label: trimmedLabel,
                time: trimmedTime,
                tag,
                programs: [...checkedPrograms],
                fixedStudents: trimmedFixed ? [trimmedFixed] : [],
            })
            setLabel('')
            setTime('')
            setTag('')
            setCheckedPrograms([])
            setFixedName('')
            setStatus('Class saved.')
        } catch (error) {
            setError(scheduleErrorMessage(error))
        } finally {
            setSaving(false)
        }
    }

    async function handleRemove(cls) {
        if (window.confirm(`Remove "${cls.label}" (${cls.time}) from ${weekdayName}? Saved attendance is not affected.`)) {
            if (saving) return
            setSaving(true)
            setError('')
            setStatus('')
            try {
                await removeScheduleClass(weekday, cls.id)
                setStatus('Class removed.')
            } catch (error) {
                setError(scheduleErrorMessage(error))
            } finally {
                setSaving(false)
            }
        }
    }

    return (
        <div className={`card student-program schedule-day${expanded ? ' is-expanded' : ''}`}>
            <h2 className="h6 mb-0">
                <button
                    type="button"
                    id={`day-toggle-${weekday}`}
                    className="student-program-toggle"
                    aria-expanded={expanded}
                    aria-controls={`day-content-${weekday}`}
                    onClick={() => setExpanded((open) => !open)}
                >
                    <span className="d-flex flex-wrap align-items-center gap-3">
                        <span className="fw-semibold">{weekdayName}</span>
                        <span className="small text-muted">{classes.length} classes</span>
                    </span>
                    <span className="student-program-chevron" aria-hidden="true">⌄</span>
                </button>
            </h2>
            <Collapse in={expanded}>
            <div id={`day-content-${weekday}`} role="region" aria-labelledby={`day-toggle-${weekday}`}>

            {error && <p className="text-danger p-3 mb-0" role="alert">{error}</p>}
            {status && <p className="text-success p-3 mb-0" role="status">{status}</p>}
            <ul className="list-group list-group-flush">
                {classes.length === 0 && (
                    <li className="list-group-item text-muted">No classes yet.</li>
                )}
                {classes.map((cls) => (
                    <li key={cls.id} className="list-group-item schedule-class-row">
                        <span className="schedule-class-time">{cls.time}</span>
                        <span className="schedule-class-info">
                            <span className="fw-semibold">{cls.label}</span>
                            {cls.tag && <span className={tagBadgeClass(cls.tag)}>{cls.tag}</span>}
                        </span>
                        <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            style={{ minHeight: '44px' }}
                            aria-label={`Remove ${cls.label} at ${cls.time} from ${weekdayName}`}
                            disabled={saving}
                            onClick={() => handleRemove(cls)}
                        >
                            Remove
                        </button>
                    </li>
                ))}
            </ul>
            <div className="card-body">
                <button
                    type="button"
                    className="btn btn-outline-primary"
                    aria-expanded={showAddForm}
                    aria-controls={`add-class-form-${weekday}`}
                    onClick={() => setShowAddForm((open) => !open)}
                >
                    {showAddForm ? 'Close add-class form' : '+ Add class'}
                </button>
                <Collapse in={showAddForm}>
                <div id={`add-class-form-${weekday}`}>
                <form className="schedule-add-form d-flex flex-column gap-2 mt-3" onSubmit={handleAdd}>
                    <fieldset disabled={saving} className="d-flex flex-column gap-2">
                    <label htmlFor={`label-${weekday}`} className="form-label mb-0">Class name</label>
                    <input
                        id={`label-${weekday}`}
                        type="text"
                        className="form-control"
                        placeholder="Class label (e.g. Adult/Teen All Level)"
                        aria-label={`Class label for ${weekdayName}`}
                        value={label}
                        onChange={(event) => setLabel(event.target.value)}
                    />
                    <label htmlFor={`time-${weekday}`} className="form-label mb-0">Start and end time</label>
                    <input
                        id={`time-${weekday}`}
                        type="text"
                        className="form-control"
                        placeholder="12:30 PM - 1:30 PM"
                        aria-label={`Class time for ${weekdayName}`}
                        value={time}
                        onChange={(event) => setTime(event.target.value)}
                    />
                    <label htmlFor={`tag-${weekday}`} className="form-label mb-0">Class tag</label>
                    <select
                        id={`tag-${weekday}`}
                        className="form-select"
                        aria-label={`Tag for ${weekdayName}`}
                        value={tag}
                        onChange={(event) => setTag(event.target.value)}
                    >
                        {TAG_OPTIONS.map((option) => (
                            <option key={option || 'none'} value={option}>{option || 'No tag'}</option>
                        ))}
                    </select>
                    <fieldset className="border rounded p-2">
                        <legend className="form-label mb-1 fs-6">Programs</legend>
                        {programOrder.map((programId) => (
                            <div key={programId} className="form-check">
                                <input
                                    className="form-check-input"
                                    type="checkbox"
                                    id={`prog-${weekday}-${programId}`}
                                    checked={checkedPrograms.includes(programId)}
                                    onChange={() => toggleProgram(programId)}
                                />
                                <label className="form-check-label" htmlFor={`prog-${weekday}-${programId}`}>
                                    {programs[programId].name}
                                </label>
                            </div>
                        ))}
                    </fieldset>
                    <label htmlFor={`fixed-${weekday}`} className="form-label mb-0">Fixed student name (private lesson)</label>
                    <input
                        id={`fixed-${weekday}`}
                        type="text"
                        className="form-control"
                        placeholder="private class student"
                        value={fixedName}
                        onChange={(event) => setFixedName(event.target.value)}
                    />
                    <button type="submit" className="btn btn-primary" style={{ minHeight: '44px' }}>
                        {saving ? 'Saving…' : 'Add Class'}
                    </button>
                    </fieldset>
                </form>
                </div>
                </Collapse>
            </div>
            </div>
            </Collapse>
        </div>
    )
}

function Schedule({ schedule, loaded, error, addScheduleClass, removeScheduleClass }) {
    return (
        <section className="container-fluid py-4 text-start">
            <h1 className="h3">Weekly Schedule</h1>
          
            <p className="text-muted small mt-2 mb-3">Select a day to view its classes or add a new one/ remove.</p>
            {error && <p className="text-danger" role="alert">{error}</p>}
            {!loaded && !error && <p role="status">Loading schedule…</p>}
            <div className="schedule-days d-flex flex-column gap-3 pb-3">
                {loaded && weekdayOrder.map((weekday) => (
                    <WeekdayColumn
                        key={weekday}
                        weekday={weekday}
                        classes={schedule[weekday] || []}
                        addScheduleClass={addScheduleClass}
                        removeScheduleClass={removeScheduleClass}
                    />
                ))}
            </div>
        </section>
    )
}

export default Schedule
