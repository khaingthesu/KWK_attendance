import { useId, useState } from 'react'
import { Modal } from 'react-bootstrap'

export default function SavedAttendanceEditor({ record, onSave }) {
    const titleId = useId()
    const [values, setValues] = useState(null)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    const label = record.classLabel || record.programName || 'Class'

    async function submit(event) {
        event.preventDefault()
        if (saving) return
        setSaving(true)
        setError('')
        try {
            await onSave({ ...values, students: values.students.split('\n') })
            setValues(null)
        } catch (error) {
            setError(error.message || 'Unable to save changes. Please try again.')
        } finally {
            setSaving(false)
        }
    }

    return <>
        <button type="button" className="btn btn-outline-primary report-action"
            aria-label={`Edit saved attendance for ${label} on ${record.date} at ${record.time}`}
            onClick={() => {
                setValues({ classLabel: label, time: record.time || '', tag: record.tag || '',
                    instructor: record.instructor || '', assistant: record.assistant || '',
                    note: record.note || '', students: record.students.join('\n') })
                setError('')
            }}>Edit</button>
        <Modal show={values !== null} onHide={() => { if (!saving) setValues(null) }}
            backdrop="static" keyboard={!saving} aria-labelledby={titleId}>
            <Modal.Header closeButton={!saving}>
                <Modal.Title id={titleId}>Edit saved attendance</Modal.Title>
            </Modal.Header>
            {values && <form onSubmit={submit}>
                <Modal.Body>
                    <p>{label} — {record.date}</p>
                    <fieldset disabled={saving}>
                        {[
                            ['classLabel', 'Class name'], ['time', 'Class time'], ['tag', 'Class tag'],
                            ['instructor', 'Instructor name'], ['assistant', 'Assistant instructor'],
                        ].map(([field, title]) => <label key={field} className="form-label d-block mb-3">
                            {title}
                            <input className="form-control mt-1" value={values[field]}
                                required={field === 'instructor' || field === 'classLabel'}
                                onChange={(event) => setValues({ ...values, [field]: event.target.value })} />
                        </label>)}
                        <label className="form-label d-block mb-3">
                            Class notes
                            <textarea className="form-control mt-1" rows={3} value={values.note}
                                onChange={(event) => setValues({ ...values, note: event.target.value })} />
                        </label>
                        <label className="form-label d-block">
                            Students present (one name per line)
                            <textarea className="form-control mt-1" rows={8} value={values.students}
                                onChange={(event) => setValues({ ...values, students: event.target.value })} />
                        </label>
                    </fieldset>
                    {error && <p className="text-danger mt-2" role="alert">{error}</p>}
                </Modal.Body>
                <Modal.Footer>
                    <button type="button" className="btn btn-outline-secondary" disabled={saving}
                        onClick={() => setValues(null)}>Cancel</button>
                    <button type="submit" className="btn btn-primary" disabled={saving}>
                        {saving ? 'Saving…' : 'Save changes'}
                    </button>
                </Modal.Footer>
            </form>}
        </Modal>
    </>
}
