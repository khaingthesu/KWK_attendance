import { collection, deleteDoc, deleteField, doc, onSnapshot, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { Modal, Tab, Tabs } from 'react-bootstrap'
import { announcementAudienceOrder, announcementAudiences } from '../data/announcements'
import { programs } from '../data/programs'
import { db } from '../firebase/firebase'

function todayDate() {
    const date = new Date()
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function newEntry() {
    return { id: doc(collection(db, 'announcements')).id, text: '', programIds: [...announcementAudienceOrder], ticketDetails: '', includedItems: '', startDate: todayDate(), endDate: '' }
}

function dateLabel(value) {
    return new Date(`${value}T12:00:00`).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
}

function Announcements({ userId }) {
    const [entries, setEntries] = useState([])
    const [history, setHistory] = useState([])
    const [loading, setLoading] = useState(true)
    const [loadError, setLoadError] = useState('')
    const [status, setStatus] = useState('')
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    const [completing, setCompleting] = useState(null)
    const [deleting, setDeleting] = useState(null)
    const [completionError, setCompletionError] = useState('')
    const [today, setToday] = useState(todayDate)
    const [editing, setEditing] = useState(null)
    const [updating, setUpdating] = useState(false)
    const [editError, setEditError] = useState('')

    function startEdit(item) {
        setEditing({
            id: item.id,
            text: item.text || '',
            programIds: Array.isArray(item.programIds) ? [...item.programIds] : item.programId === 'all' ? Object.keys(programs) : item.programId ? [item.programId] : [],
            ticketDetails: item.ticketDetails || '',
            includedItems: item.includedItems || '',
            startDate: item.startDate || '',
            endDate: item.endDate || '',
        })
        setEditError('')
        setStatus('')
    }

    function updateEdit(field, value) {
        setEditing((current) => ({ ...current, [field]: value }))
        setEditError('')
    }

    async function saveEdit(event) {
        event.preventDefault()
        if (updating || !editing) return
        if (!editing.programIds.length) {
            setEditError('Choose at least one program.')
            return
        }
        if (!editing.text.trim() || !editing.startDate || (editing.endDate && editing.endDate < editing.startDate)) {
            setEditError('Enter announcement text and a start date. The end date must be on or after the start date.')
            return
        }
        setUpdating(true)
        setEditError('')
        try {
            await updateDoc(doc(db, 'announcements', editing.id), {
                text: editing.text.trim(),
                programIds: editing.programIds,
                programNames: editing.programIds.map((id) => announcementAudiences[id]?.name || programs[id]?.name || id),
                ticketDetails: editing.ticketDetails.trim(),
                includedItems: editing.includedItems.trim(),
                startDate: editing.startDate,
                endDate: editing.endDate || null,
                updatedAt: serverTimestamp(),
                updatedBy: userId,
            })
            setEditing(null)
            setStatus('Announcement updated.')
        } catch {
            setEditError('Unable to save changes. Your edits are still here. Check your connection and permissions, then try again.')
        } finally {
            setUpdating(false)
        }
    }

    useEffect(() => onSnapshot(collection(db, 'announcements'), (snapshot) => {
        setHistory(snapshot.docs.map((item) => ({ ...item.data(), id: item.id }))
            .sort((a, b) => (b.startDate || '').localeCompare(a.startDate || '') || a.id.localeCompare(b.id)))
        setLoading(false)
        setLoadError('')
    }, () => {
        setLoading(false)
        setLoadError('Unable to load announcements. Check your connection and Firestore permissions.')
    }), [])

    useEffect(() => {
        const timer = window.setInterval(() => setToday(todayDate()), 60_000)
        return () => window.clearInterval(timer)
    }, [])

    function updateEntry(id, field, value) {
        setEntries((current) => current.map((entry) => entry.id === id ? { ...entry, [field]: value } : entry))
        setStatus('')
        setError('')
    }

    async function handleSave(event) {
        event.preventDefault()
        if (saving || !entries.length) return
        setStatus('')
        setError('')
        if (entries.some((entry) => !entry.programIds.length || entry.programIds.some((id) => !announcementAudienceOrder.includes(id)))) {
            setError('Choose at least one program for every announcement.')
            return
        }
        if (entries.some((entry) => !entry.text.trim() || !entry.startDate || (entry.endDate && entry.endDate < entry.startDate))) {
            setError('Enter text and a start date for every announcement. If provided, the end date must be on or after the start date.')
            return
        }
        setSaving(true)
        try {
            const batch = writeBatch(db)
            entries.forEach((entry) => {
                batch.set(doc(db, 'announcements', entry.id), {
                    text: entry.text.trim(), startDate: entry.startDate, endDate: entry.endDate || null, completed: false,
                    createdAt: serverTimestamp(), createdBy: userId,
                    programIds: entry.programIds,
                    programNames: entry.programIds.map((id) => announcementAudiences[id].name),
                    ticketDetails: entry.ticketDetails.trim(),
                    includedItems: entry.includedItems.trim(),
                })
            })
            await batch.commit()
            setEntries([])
            setStatus('Announcements saved. You can find them in History.')
        } catch {
            setError('Unable to save announcements. Your entries are still here. Check your connection and Firestore permissions, then try again.')
        } finally {
            setSaving(false)
        }
    }

    async function setComplete(id, completed) {
        if (completing || deleting) return
        setCompleting(id)
        setCompletionError('')
        setStatus('')
        try {
            await updateDoc(doc(db, 'announcements', id), {
                completed,
                completedAt: completed ? serverTimestamp() : deleteField(),
                completedBy: completed ? userId : deleteField(),
            })
            setStatus(completed ? 'Announcement marked complete and kept in History. Use Undo beside its status to restore it.' : 'Completion undone. The announcement follows its original date range again.')
        } catch {
            setCompletionError('Unable to update the announcement. Please check your connection and try again.')
        } finally {
            setCompleting(null)
        }
    }

    async function deleteAnnouncement(item) {
        if (completing || deleting) return
        if (!window.confirm(`Permanently delete this announcement? It will be removed from History and Attendance. This cannot be undone.\n\n${item.text}`)) return
        setDeleting(item.id)
        setCompletionError('')
        setStatus('')
        try {
            await deleteDoc(doc(db, 'announcements', item.id))
            setStatus('Announcement deleted.')
        } catch {
            setCompletionError('Unable to delete the announcement. Check your connection and try again.')
        } finally {
            setDeleting(null)
        }
    }

    function renderList(items, emptyMessage, allowDelete = false) {
        if (loading) return <p role="status">Loading announcements…</p>
        if (loadError) return null
        if (!items.length) return <p className="text-muted">{emptyMessage}</p>
        return <ul className="list-group">
            {items.map((item) => {
                const state = item.completed ? 'Completed' : item.endDate && item.endDate < today ? 'Ended' : item.startDate > today ? 'Upcoming' : 'Active'
                return <li key={item.id} className="list-group-item">
                    <div className="d-flex flex-wrap justify-content-between gap-2 mb-2">
                        <span className="fw-semibold">{dateLabel(item.startDate)} – {item.endDate ? dateLabel(item.endDate) : 'No end date'}</span>
                        <div className="d-flex flex-wrap align-items-center gap-2">
                            <span className={`badge ${state === 'Active' ? 'bg-success' : 'bg-secondary'}`}>{state}</span>
                            <button type="button" className="btn btn-sm btn-outline-primary" disabled={Boolean(completing || deleting || updating)} onClick={() => startEdit(item)}>Edit</button>
                            <button type="button" className="btn btn-sm btn-outline-primary" disabled={Boolean(completing || deleting)} onClick={() => setComplete(item.id, !item.completed)}>
                                {completing === item.id ? 'Updating…' : item.completed ? 'Undo' : 'Mark complete'}
                            </button>
                            {allowDelete && <button type="button" className="btn btn-sm btn-outline-danger" disabled={Boolean(completing || deleting)} onClick={() => deleteAnnouncement(item)}>
                                {deleting === item.id ? 'Deleting…' : 'Delete'}
                            </button>}
                        </div>
                    </div>
                    <p className="fw-semibold mb-2">Programs: {Array.isArray(item.programIds) ? (item.programNames || item.programIds.map((id) => announcementAudiences[id]?.name || programs[id]?.name || id)).join(', ') : item.programName || (item.programId === 'all' ? 'All programs' : programs[item.programId]?.name) || 'Not specified'}</p>
                    <p style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{item.text}</p>
                    {item.ticketDetails && <p className="mt-2" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}><strong>Prices?</strong>{item.ticketDetails}</p>}
                    {item.includedItems && <p className="mt-2" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}><strong>What’s included: </strong>{item.includedItems}</p>}
                    {item.createdAt?.toDate && <p className="text-muted small mt-2">Saved {item.createdAt.toDate().toLocaleString()}</p>}
                    {item.completedAt?.toDate && <p className="text-muted small mt-2">Completed {item.completedAt.toDate().toLocaleString()}</p>}
                </li>
            })}
        </ul>
    }

    return (
        <section className="container-fluid py-4 text-start">
            <h1 className="h3">Daily Announcements</h1>
            <p className="text-muted mb-3">Choose a start date and an optional end date. Leave the end date blank to announce until you mark it complete. Saved announcements stay in History.</p>
            {loadError && <p className="text-danger" role="alert">{loadError}</p>}
            {status && <p className="text-success mb-3" role="status">{status}</p>}
            {completionError && <p className="text-danger" role="alert">{completionError}</p>}
            <Tabs defaultActiveKey="announcements" id="announcement-tabs" className="mb-3">
                <Tab eventKey="announcements" title="Announcements">
                    <button type="button" className="btn btn-outline-primary mb-3" disabled={saving || entries.length >= 100} aria-expanded={entries.length > 0} aria-controls="new-announcement-form" onClick={() => { setEntries((current) => [...current, newEntry()]); setStatus(''); setError('') }}>Add New Announcement</button>
                    {entries.length > 0 && <form id="new-announcement-form" onSubmit={handleSave} className="d-flex flex-column gap-3">
                        {entries.map((entry, index) => <fieldset key={entry.id} className="card p-3" disabled={saving}>
                            <legend className="h6 float-none w-auto px-1">Announcement {index + 1}</legend>
                            <fieldset className="mb-3">
                                <legend className="form-label fs-6">Programs (choose one or more)</legend>
                                {announcementAudienceOrder.map((programId) => <div key={programId} className="form-check">
                                    <input id={`program-${entry.id}-${programId}`} type="checkbox" className="form-check-input" checked={entry.programIds.includes(programId)} onChange={(event) => updateEntry(entry.id, 'programIds', event.target.checked ? [...entry.programIds, programId] : entry.programIds.filter((id) => id !== programId))} />
                                    <label htmlFor={`program-${entry.id}-${programId}`} className="form-check-label">{announcementAudiences[programId].name}</label>
                                </div>)}
                            </fieldset>
                            <label htmlFor={`text-${entry.id}`} className="form-label">Announcement text</label>
                            <textarea id={`text-${entry.id}`} className="form-control mb-3" rows={4} placeholder="Enter announcement here" required value={entry.text} onChange={(event) => updateEntry(entry.id, 'text', event.target.value)} />
                            <label htmlFor={`ticket-${entry.id}`} className="form-label">Ticket / price details (optional)</label>
                            <textarea id={`ticket-${entry.id}`} className="form-control mb-3" rows={2} placeholder="" value={entry.ticketDetails} onChange={(event) => updateEntry(entry.id, 'ticketDetails', event.target.value)} />
                            <label htmlFor={`included-${entry.id}`} className="form-label">What’s included (optional)</label>
                            <textarea id={`included-${entry.id}`} className="form-control mb-3" rows={2} placeholder =" "  value={entry.includedItems} onChange={(event) => updateEntry(entry.id, 'includedItems', event.target.value)} />
                            <div className="row g-3">
                                <div className="col-sm-6">
                                    <label htmlFor={`start-${entry.id}`} className="form-label">From date</label>
                                    <input id={`start-${entry.id}`} type="date" className="form-control" required value={entry.startDate} onChange={(event) => updateEntry(entry.id, 'startDate', event.target.value)} />
                                </div>
                                <div className="col-sm-6">
                                    <label htmlFor={`end-${entry.id}`} className="form-label">To date (optional, inclusive)</label>
                                    <input id={`end-${entry.id}`} type="date" className="form-control" min={entry.startDate} value={entry.endDate} onChange={(event) => updateEntry(entry.id, 'endDate', event.target.value)} />
                                </div>
                            </div>
                            {entries.length > 1 && <button type="button" className="btn btn-outline-danger align-self-start mt-3" aria-label={`Remove announcement ${index + 1}`} onClick={() => setEntries((current) => current.filter((item) => item.id !== entry.id))}>Remove</button>}
                        </fieldset>)}
                        <div className="d-flex flex-wrap gap-2">
                            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save announcements'}</button>
                            <button type="button" className="btn btn-outline-secondary" disabled={saving} onClick={() => { setEntries([]); setError('') }}>Cancel</button>
                        </div>
                        {error && <p className="text-danger" role="alert">{error}</p>}
                    </form>}
                    <h2 className="h5 mt-4 mb-3">Active announcements</h2>
                    {renderList(history.filter((item) => !item.completed && item.startDate <= today && (!item.endDate || item.endDate >= today)), 'No active announcements for today.')}
                </Tab>
                <Tab eventKey="history" title="History">
                    <h2 className="h5">Announcement history</h2>
                    <p className="text-muted mb-3">All saved announcements, including upcoming, ended, and completed deals, ordered by start date.</p>
                    {renderList(history, 'No saved announcements yet.', true)}
                </Tab>
            </Tabs>
            <Modal show={Boolean(editing)} onHide={() => { if (!updating) setEditing(null) }} backdrop={updating ? 'static' : true} keyboard={!updating} centered scrollable aria-labelledby="edit-announcement-title">
                <Modal.Header closeButton={!updating}>
                    <Modal.Title id="edit-announcement-title">Edit announcement</Modal.Title>
                </Modal.Header>
                {editing && <form onSubmit={saveEdit} className="announcement-edit-form">
                    <Modal.Body>
                        <fieldset disabled={updating}>
                            <fieldset className="mb-3">
                                <legend className="form-label fs-6">Programs (choose one or more)</legend>
                                {[...new Set([...announcementAudienceOrder, ...Object.keys(programs), ...editing.programIds])].map((id) => <div key={id} className="form-check">
                                    <input id={`edit-program-${id}`} type="checkbox" className="form-check-input" checked={editing.programIds.includes(id)} onChange={(event) => updateEdit('programIds', event.target.checked ? [...editing.programIds, id] : editing.programIds.filter((value) => value !== id))} />
                                    <label htmlFor={`edit-program-${id}`} className="form-check-label">{announcementAudiences[id]?.name || programs[id]?.name || id}</label>
                                </div>)}
                            </fieldset>
                            <label htmlFor="edit-announcement-text" className="form-label">Announcement text</label>
                            <textarea id="edit-announcement-text" className="form-control mb-3" rows={4} required autoFocus value={editing.text} onChange={(event) => updateEdit('text', event.target.value)} />
                            <label htmlFor="edit-announcement-ticket" className="form-label">Ticket / price details (optional)</label>
                            <textarea id="edit-announcement-ticket" className="form-control mb-3" rows={2} value={editing.ticketDetails} onChange={(event) => updateEdit('ticketDetails', event.target.value)} />
                            <label htmlFor="edit-announcement-included" className="form-label">What’s included (optional)</label>
                            <textarea id="edit-announcement-included" className="form-control mb-3" rows={2} value={editing.includedItems} onChange={(event) => updateEdit('includedItems', event.target.value)} />
                            <label htmlFor="edit-announcement-start" className="form-label">From date</label>
                            <input id="edit-announcement-start" type="date" className="form-control mb-3" required value={editing.startDate} onChange={(event) => updateEdit('startDate', event.target.value)} />
                            <label htmlFor="edit-announcement-end" className="form-label">To date (optional, inclusive)</label>
                            <input id="edit-announcement-end" type="date" className="form-control" min={editing.startDate} value={editing.endDate} onChange={(event) => updateEdit('endDate', event.target.value)} />
                        </fieldset>
                        {editError && <p className="text-danger mt-3" role="alert">{editError}</p>}
                    </Modal.Body>
                    <Modal.Footer>
                        <button type="button" className="btn btn-secondary" disabled={updating} onClick={() => setEditing(null)}>Cancel</button>
                        <button type="submit" className="btn btn-primary" disabled={updating}>{updating ? 'Saving…' : 'Save changes'}</button>
                    </Modal.Footer>
                </form>}
            </Modal>
        </section>
    )
}

export default Announcements
