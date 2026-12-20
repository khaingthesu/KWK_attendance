const prefix = 'attendance-announcements:'
const dismissedPopups = new Set()

export function wasDismissed(key) {
    if (dismissedPopups.has(key)) return true
    try {
        return window.localStorage.getItem(key) === 'true'
    } catch {
        return false
    }
}

export function dismissAnnouncements(key) {
    dismissedPopups.add(key)
    try {
        window.localStorage.setItem(key, 'true')
    } catch {
        // Remember locally when browser storage is unavailable.
    }
}

export function resetAnnouncementDismissals() {
    dismissedPopups.clear()
    try {
        for (let index = window.localStorage.length - 1; index >= 0; index -= 1) {
            const key = window.localStorage.key(index)
            if (key?.startsWith(prefix)) window.localStorage.removeItem(key)
        }
    } catch {
        // The in-memory dismissals are still reset when storage is unavailable.
    }
}
