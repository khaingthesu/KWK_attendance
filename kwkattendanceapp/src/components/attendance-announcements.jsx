import { useEffect, useState } from 'react'
import { collection, onSnapshot } from 'firebase/firestore'
import { Button, Modal } from 'react-bootstrap'
import { db } from '../firebase/firebase'
import { announcementsByProgram } from '../data/announcements'
import { dismissAnnouncements, wasDismissed } from '../data/announcement-dismissals'

function todayDate() {
    const date = new Date()
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export default function AttendanceAnnouncements({ instructor }) {
    const [announcements, setAnnouncements] = useState([])
    const [today, setToday] = useState(todayDate)
    const [dismissed, setDismissed] = useState('')
    const [openedManually, setOpenedManually] = useState(false)
    const [loaded, setLoaded] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => onSnapshot(collection(db, 'announcements'), (snapshot) => {
        setAnnouncements(snapshot.docs.map((item) => ({ ...item.data(), id: item.id })))
        setLoaded(true)
        setError('')
    }, () => setError('Unable to load today’s announcements. Check your connection and refresh to try again.')), [])

    useEffect(() => {
        const updateToday = () => setToday(todayDate())
        const timer = window.setInterval(updateToday, 60_000)
        window.addEventListener('focus', updateToday)
        return () => {
            window.clearInterval(timer)
            window.removeEventListener('focus', updateToday)
        }
    }, [])

    const groups = announcementsByProgram(announcements, today)
    const noticesById = new Map()
    for (const group of groups) {
        for (const item of group.announcements) {
            if (!noticesById.has(item.id)) noticesById.set(item.id, { ...item, programs: [] })
            noticesById.get(item.id).programs.push({ id: group.id, name: group.name })
        }
    }
    const notices = [...noticesById.values()]
    const popupKey = `attendance-announcements:${JSON.stringify([today, instructor])}`
    const show = loaded && !error && (openedManually || (Boolean(instructor) && dismissed !== popupKey && !wasDismissed(popupKey)))
    function close() {
        if (instructor) {
            dismissAnnouncements(popupKey)
            setDismissed(popupKey)
        }
        setOpenedManually(false)
    }

    return <>
        {error && <p className="text-danger mb-3" role="alert">{error}</p>}
        <Button variant="primary" className="announcement-view-button mb-3" disabled={!loaded || Boolean(error)} onClick={() => setOpenedManually(true)}>
            <span className="announcement-sparkle" aria-hidden="true">✦</span>
            <span className="announcement-button-label">View today’s announcements</span>
            <span className="announcement-sparkle announcement-sparkle-last" aria-hidden="true">✧</span>
        </Button>
        <Modal show={show} onHide={close} size="lg" fullscreen="sm-down" className="attendance-announcements-modal" scrollable centered aria-labelledby="today-announcements-title">
            <Modal.Header closeButton>
                <Modal.Title id="today-announcements-title">Today’s announcements</Modal.Title>
            </Modal.Header>
            <Modal.Body>
                {groups.length === 0 ? <p>No announcements for today.</p> : <>
                <p className="text-muted mb-3">Please announce at the end of class — {new Date(`${today}T12:00:00`).toLocaleDateString()}.</p>
                <div className="announcement-notices">
                    {notices.map((item) => <article key={item.id} className="announcement-notice" aria-label="Announcement">
                        <div className="announcement-notice-description">
                            <p className="fw-semibold">{item.text}</p>
                            {item.ticketDetails && <p className="mt-2"><strong>Price: </strong>{item.ticketDetails}</p>}
                            {item.includedItems && <p className="mt-2"><strong>Includes: </strong>{item.includedItems}</p>}
                        </div>
                        <div className="announcement-notice-programs">
                            <p className="small text-muted mb-1">For</p>
                            <p>{item.programs.map((program) => program.name).join(', ')}</p>
                        </div>
                    </article>)}
                </div>
                </>}
            </Modal.Body>
            <Modal.Footer><Button onClick={close}>Okay</Button></Modal.Footer>
        </Modal>
    </>
}
