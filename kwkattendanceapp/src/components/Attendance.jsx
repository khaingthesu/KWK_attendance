import { useEffect, useState } from 'react'
import { Button } from 'react-bootstrap'
import AttendanceAnnouncements from './attendance-announcements'
import SavedAttendanceEditor from './saved-attendance-editor'
import { Link } from 'react-router-dom'
import { recordInstructor } from '../data/attendance'
import { classRoster, weekdayIdFromDate } from '../data/schedule'

// Badge color for a class tag.
function tagBadgeClass(tag) {
    if (tag === 'ZOOM') return 'badge text-bg-info'
    if (tag === 'SPARRING') return 'badge text-bg-warning'
    if (tag === 'In Person') return 'badge text-bg-secondary'
    return ''
}

function Attendance({ date, setDate, attendance, savedAttendance, updateSavedAttendance, draftMeta, setDraft, saveAttendance, extras, addExtra, removeExtra, roster, schedule, selectedClassId, setSelectedClassId }) {
const [saving, setSaving] = useState(false)
const [newName, setNewName] = useState('')
const [search, setSearch] = useState('')
const [summaryTop, setSummaryTop] = useState(0)
// Keep the class summary below the sticky navigation, including its mobile menu.
useEffect(() => {
    const navbar = document.querySelector('.app-navbar')
    if (!navbar) return
    const updateSummaryTop = () => {
        const top = Number.parseFloat(getComputedStyle(navbar).top) || 0
        setSummaryTop(top + navbar.getBoundingClientRect().height + 8)
    }
    updateSummaryTop()
    const observer = new ResizeObserver(updateSummaryTop)
    observer.observe(navbar)
    window.addEventListener('resize', updateSummaryTop)
    return () => {
        observer.disconnect()
        window.removeEventListener('resize', updateSummaryTop)
    }
}, [])
// Pre-class instructor entry point. Before a class is selected there is no
// class record to store against, so this holds the instructor chosen in Stage 1.
// It enforces the "pick an instructor before the class dropdown unlocks" rule.
// Once a class is selected, the instructor/assistant fields reflect and edit
// THAT class's own stored value (draft first, then saved record); each class
// keeps its own instructor, and this pre-class value only seeds a class that
// has none yet.
const [pendingInstructor, setPendingInstructor] = useState('')
// Changing the date clears the selected class and the pre-class instructor.
useEffect(() => { setSelectedClassId(''); setPendingInstructor('') }, [date, setSelectedClassId])
// Clear the search box when switching classes so the new roster shows in full.
useEffect(() => { setSearch('') }, [selectedClassId])

const weekdayId = weekdayIdFromDate(date)
const dayClasses = schedule[weekdayId] || []
const savedClassCount = Object.keys(savedAttendance || {}).filter((key) => key.startsWith(`${date}/`)).length
const selectedClass = dayClasses.find((cls) => cls.id === selectedClassId) || null
// Live combined roster for the selected class (from Firestore).
const students = selectedClass ? classRoster(selectedClass, roster) : []

// Each date + class keeps its own marks.
const recordKey = selectedClass ? `${date}/${selectedClass.id}` : ''
const presentStudents = (recordKey && attendance[recordKey]) || []
const extraStudents = [...new Set([...(extras[recordKey] || []), ...presentStudents.filter((name) => !students.includes(name))])]

// This class's own stored instructor/assistant: draft value first (per-class,
// survives reload), then the saved record. Legacy records without these fields
// fall back to '' and render blank. When no class is selected we show the
// pre-class instructor from Stage 1 so the gating rule still works.
const storedInstructor = recordKey
    ? recordInstructor(draftMeta?.[recordKey], savedAttendance?.[recordKey])
    : ''

const storedAssistant = draftMeta?.[recordKey]?.assistant ?? savedAttendance?.[recordKey]?.assistant ?? ''
const classNote = draftMeta?.[recordKey]?.note ?? savedAttendance?.[recordKey]?.note ?? ''

const displayedInstructor = selectedClass ? storedInstructor : pendingInstructor


// Build the metadata written alongside a draft/save for the selected class,
// using the given instructor/assistant (defaults keep the class's current values).
function metaFor(instructor = storedInstructor, assistant = storedAssistant) {
    if (!selectedClass) return null
    const saved = savedAttendance?.[recordKey]
    return { label: saved?.classLabel ?? selectedClass.label, time: saved?.time ?? selectedClass.time,
        tag: saved?.tag ?? selectedClass.tag, instructor, assistant, note: classNote }
}
const classMeta = metaFor()

function togglePresent(name) {
const current = attendance[recordKey] || []
const updated = current.includes(name)
    ? current.filter((student) => student !== name)
    : [...current, name]
setDraft(recordKey, updated, classMeta)
}

// Persist a change to the selected class's instructor or assistant into THAT
// class's record (draft doc, and the saved record too when it exists), so the
// change propagates to Reports. The instructor remains editable at any time.
function changeInstructor(instructor) {
    setDraft(recordKey, attendance[recordKey] || [], metaFor(instructor, storedAssistant))
}

return (
<section className="container py-4 text-start" style={{ maxWidth: '480px' }}>
    <AttendanceAnnouncements key={pendingInstructor} instructor={pendingInstructor} />
    <header className="page-intro">
     
        <h1 className="h3">Attendance</h1>
     
    </header>

    <div className="mb-3">
    <label htmlFor="attendance-date" className="form-label">Today's Date</label>
    <input
        id="attendance-date"
        type="date"
        className="form-control form-control-lg"
        value={date}
        onChange={(event) => { setDate(event.target.value) }}
    />
    </div>


    {/* STAGE 1 — shown once a date is chosen, before any class is selected. */}
    {date && (
    <>
        {/* Instructor dropdown — per class. Before a class is selected this is the
            entry point (pre-class instructor) that unlocks the class dropdown.
            Once a class is selected it shows and edits THAT class's own stored
            instructor; changing it persists to that class's record. Does not
            filter the list. Placeholder options; wire to real instructor data later. */}
        <div className="mb-3">
        <label htmlFor="instructor-select" className="form-label">Name: </label>
        <select
            id="instructor-select"
            className="form-select"
            value={displayedInstructor}
            onChange={(event) => {
                const value = event.target.value
                setPendingInstructor(value)
                if (!value) {
                    // Leaving a class must not erase its recorded instructor.
                    setSelectedClassId('')
                    return
                }
                if (selectedClass) changeInstructor(value)
            }}
        >
            <option value="">Who takes the attendance?</option>
            {[...new Set([
                'Shihan Michelle', 'Sensei Zelda', 'Sensei Diane', 'Sensei David',
                'Senpai Maria', 'Senpai Tak', 'Senpai Khaing', 'Senpai Ren',
                'Senpai Zach', 'Rachel', 'Arsenio', displayedInstructor,
            ])].filter(Boolean).map((name) => <option key={name} value={name}>{name}</option> )}
        </select>
        </div>

        {/* Class dropdown — selects the active class for the day.
            Populated from the scheduled classes for the selected day.
            No class is pre-selected: starts on a disabled placeholder. */}
        <div className="mb-3">
        <label htmlFor="class-select" className="form-label">Class</label>
        <select
            id="class-select"
            className="form-select"
            value={selectedClassId}
            onChange={(event) => {
                const newClassId = event.target.value
                setSelectedClassId(newClassId)
                // Seed a class that has no instructor yet with the current
                // selection, so each class starts with the chosen instructor but
                // keeps its own value independently afterward. A class that
                // already has a stored instructor is left untouched.
                const newClass = dayClasses.find((cls) => cls.id === newClassId)
                if (newClass && displayedInstructor) {
                    const newKey = `${date}/${newClass.id}`
                    const existing = draftMeta?.[newKey]?.instructor || savedAttendance?.[newKey]?.instructor || ''
                    if (!existing) {
                        setDraft(newKey, attendance[newKey] || [], {
                            label: newClass.label, time: newClass.time, tag: newClass.tag,
                            instructor: displayedInstructor,
                            assistant: draftMeta?.[newKey]?.assistant || savedAttendance?.[newKey]?.assistant || '',
                        })
                    }
                }
            }}
            disabled={!displayedInstructor}
        >
            <option value="" disabled>Select class</option>
            {dayClasses.map((cls) => (
                <option key={cls.id} value={cls.id}>{cls.label} — {cls.time}</option>
            ))}
        </select>
        {!displayedInstructor && (
            <div className="form-text text-danger">Please select an instructor first.</div>
        )}
        </div>


    </>
    )}

    {/* STAGE 2 — shown once a class is selected: the roster and class-specific content. */}
    {date && selectedClass && storedInstructor && (
    <>
        <div className="attendance-class-summary mb-3" style={{ top: summaryTop }}>
        <h2 className="h5">
            {selectedClass.label} — {selectedClass.time}
            {selectedClass.tag && <span className={`${tagBadgeClass(selectedClass.tag)} ms-2`}>{selectedClass.tag}</span>}
        </h2>
        <p className="mb-0" aria-live="polite" aria-atomic="true">
        {presentStudents.length} of {students.length} students present
        </p>
        </div>

        <div className="input-group mb-3" style={{ maxWidth: '260px' }}>
        
        <input
            type="text"
            className="form-control form-control-lg"
            placeholder="Search students"
            aria-label="Search students"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
        />
        {search && (
            <button
                type="button"
                className="btn btn-outline-secondary"
                aria-label="Clear search"
                onClick={() => setSearch('')}
            >
                Clear
            </button>
        )}
        </div>

        <ul className="list-group">
        {students
        .filter((name) => name.toLowerCase().includes(search.trim().toLowerCase()))
        .map((name) => {
            const isPresent = presentStudents.includes(name)

            return (
            <li key={name} className={`list-group-item d-flex justify-content-between align-items-center gap-3${isPresent ? ' attendance-present' : ''}`}>
                <span>
                {name}
                {isPresent && <span className="d-block text-success">Present ✓</span>}
                </span>
                <button
                type="button"
                className={`btn ${isPresent ? 'btn-outline-secondary' : 'btn-success'}`}
                style={{ minHeight: '44px', minWidth: '90px' }}
                aria-label={`${isPresent ? 'Undo present for' : 'Mark present for'} ${name}`}
                onClick={() => togglePresent(name)}
                >
                {isPresent ? 'Undo' : 'Present'}
                </button>
            </li>
            )
        })}
        </ul>

        {extraStudents.length > 0 && (
        <ul className="list-group mt-2">
            {extraStudents.map((name) => {
                const isPresent = presentStudents.includes(name)
                return (
                <li key={name} className={`list-group-item d-flex justify-content-between align-items-center gap-3${isPresent ? ' attendance-present' : ''}`}>
                    <span>
                    {name} <span className="badge text-bg-secondary">Added</span>
                    {isPresent && <span className="d-block text-success">Present ✓</span>}
                    </span>
                    <span className="d-flex gap-2">
                    <button
                        type="button"
                        className={`btn ${isPresent ? 'btn-outline-secondary' : 'btn-success'}`}
                        style={{ minHeight: '44px', minWidth: '90px' }}
                        aria-label={`${isPresent ? 'Undo present for' : 'Mark present for'} ${name}`}
                        onClick={() => {
                            const updated = isPresent
                                ? presentStudents.filter((s) => s !== name)
                                : [...presentStudents, name]
                            setDraft(recordKey, updated, classMeta)
                        }}
                    >
                        {isPresent ? 'Undo' : 'Present'}
                    </button>
                    <button
                        type="button"
                        className="btn btn-outline-danger"
                        style={{ minHeight: '44px' }}
                        aria-label={`Remove ${name}`}
                        onClick={() => { removeExtra(recordKey, name, classMeta) }}
                    >
                        Remove
                    </button>
                    </span>
                </li>
                )
            })}
        </ul>
        )}

        <form
            className="d-flex gap-2 mt-3"
            onSubmit={(event) => {
                event.preventDefault()
                addExtra(recordKey, newName, classMeta)
                setNewName('')
            }}
        >
            <input
                type="text"
                className="form-control form-control-lg"
                placeholder="Add Students Manually"
                aria-label="Add a student from another class"
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-lg" style={{ minWidth: '90px' }}>
                Add
            </button>
        </form>

        <div className="mt-4">
            <label htmlFor="class-note" className="form-label">Notes for {selectedClass.label} — {selectedClass.time}</label>
            <textarea
                id="class-note"
                className="form-control"
                rows={4}
                placeholder="Write notes for this class."
                value={classNote}
                onChange={(event) => setDraft(recordKey, presentStudents, { ...classMeta, note: event.target.value })}
            />
        </div>

    </>
    )}
    {date && (
    <div className="mt-4">
        {selectedClass && (
        <>
        <p className="text-muted">Save attendance for {selectedClass.label} — {selectedClass.time} on {date}. Each class is saved separately. </p>
        <button
            type="button"
            className="btn btn-danger btn-lg w-100 mt-3"
            disabled={presentStudents.length === 0 || !storedInstructor || saving}
            onClick={async () => {
                setSaving(true)
                try {
                    if (await saveAttendance(selectedClass.id)) {
                        window.alert(`Attendance saved for ${selectedClass.label} — ${selectedClass.time} on ${date}.`)
                    } else {
                        window.alert('Attendance was not saved. Check this class’s instructor and your connection, then try again.')
                    }
                } catch {
                    window.alert('Unable to save attendance. Please try again.')
                } finally {
                    setSaving(false)
                }
            }}
        >
            {saving ? 'Saving…' : "Save This Class’s Attendance"}
        </button>
        </>

  
        )}
        <div className="alert alert-info mt-3 mb-0" aria-live="polite" aria-atomic="true">
            <div className="fw-semibold">Saved attendance — <time dateTime={date}>{date}</time></div>
            <div>{savedClassCount} {savedClassCount === 1 ? 'class' : 'classes'} saved for this date.</div>
            {Object.entries(savedAttendance || {}).filter(([, record]) => record.date === date).map(([key, record]) => (
                <div key={key} className="d-flex justify-content-between align-items-center gap-2 mt-3">
                    <span>{record.classLabel || record.programName || 'Class'} — {record.time}</span>
                    <SavedAttendanceEditor record={record} onSave={(changes) => updateSavedAttendance(key, changes)} />
                </div>
            ))}
        </div>
        <Button variant="outline-primary" as={Link} to="/reports" className="d-inline-block mt-3">View Attendance Reports</Button>
    </div>
    )}
</section>

)
}

export default Attendance
