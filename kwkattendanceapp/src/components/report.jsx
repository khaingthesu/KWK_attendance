import { useState } from 'react'
import SavedAttendanceEditor from './saved-attendance-editor'

// Convert a "09:30 AM" time string into minutes since midnight, for sorting.
function timeToMinutes(time) {
const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(time || '')
if (!match) return Number.MAX_SAFE_INTEGER
let hour = parseInt(match[1], 10) % 12
if (/PM/i.test(match[3])) hour += 12
return hour * 60 + parseInt(match[2], 10)
}

function Report({ today, savedAttendance, undoPresent, notes, updateSavedAttendance }) {
const [selectedDate, setSelectedDate] = useState(today)
const selectedRecords = Object.entries(savedAttendance)
.filter(([, record]) => record.date === selectedDate)
const dayNote = notes?.[selectedDate] || ''

// Group the day's records by class time, then order the times chronologically.
const timeGroups = {}
selectedRecords.forEach(([recordKey, record]) => {
const label = record.time || 'No time'
if (!timeGroups[label]) timeGroups[label] = []
timeGroups[label].push([recordKey, record])
})
const orderedTimes = Object.keys(timeGroups).sort((a, b) => timeToMinutes(a) - timeToMinutes(b))

return (
<section className="attendance-report container py-4 text-start">


<div className="report-controls d-flex flex-wrap align-items-end gap-3 mb-4">
    <div style={{ maxWidth: '280px' }}>
    <label htmlFor="report-date" className="form-label">Attendance Date</label>
    <input
        id="report-date"
        type="date"
        className="form-control form-control-lg"
        value={selectedDate}
        onChange={(event) => setSelectedDate(event.target.value)}
    />
    </div>
    <button
    type="button"
    className="btn btn-danger btn-lg"
    disabled={!selectedDate || selectedRecords.length === 0}
    onClick={() => window.print()}
    >
    Save PDF
    </button>
</div>

{!selectedDate && <p role="status">Select a date.</p>}
{selectedDate && selectedRecords.length === 0 && <p role="status">No attendance saved for this date.</p>}

{selectedDate && dayNote && (
<div className="mb-4">
    <h2 className="h5">Previous day notes</h2>
    <p style={{ whiteSpace: 'pre-wrap' }}>{dayNote}</p>
</div>
)}

{orderedTimes.map((timeLabel) => (
<div key={timeLabel} className="mb-5">
    {timeGroups[timeLabel].map(([recordKey, record]) => {
    const recordLabel = record.classLabel || record.programName
    return (
    <div key={recordKey} className="report-class-section mb-4">
        <div className="report-class-title">
            <span className="report-class-name">{recordLabel}</span>
            <span className="report-class-time">{timeLabel}</span>
        </div>
        <div className="my-2">
            <SavedAttendanceEditor record={record} onSave={(changes) => updateSavedAttendance(recordKey, changes)} />
        </div>
        <p className="mb-2"><strong>Name:</strong> {record.instructor || 'Select instructor'}</p>
            {record.assistant && (
                <p className="mb-2"><strong>Assistant instructor:</strong> {record.assistant}</p>
            )}
        <div className="report-class-note mb-3">
            <strong>Class notes:</strong>
            <p className="mb-0" style={{ whiteSpace: 'pre-wrap' }}>{record.note ? record.note : '—'}</p>
        </div>
        <div className="table-responsive">
        <table className="table align-middle" aria-label={`${recordLabel} at ${timeLabel}`}>
            <thead className="visually-hidden">
            <tr>
                <th scope="col">Student</th>
                <th scope="col" className="report-action">Action</th>
            </tr>
            </thead>
            <tbody>
            {record.students.map((name) => (
                <tr key={name}>
                <td>{name}</td>
                <td className="report-action text-end">
                    <button
                    type="button"
                    className="btn btn-outline-danger"
                    style={{ minHeight: '44px' }}
                    aria-label={`Undo present for ${name} in ${recordLabel} at ${timeLabel}`}
                    onClick={() => undoPresent(recordKey, name)}
                    >
                    Undo
                    </button>
                </td>
                </tr>
            ))}
            </tbody>
        </table>
        <span aria-live="polite">({record.students.length} students present)</span>
        </div>
    </div>
    )
    })}
</div>
))}
</section>
)
}

export default Report
