import { programOrder, programs } from './programs.js'

export const announcementAudiences = {
    'junior-programs': { name: 'Junior Programs' },
    'adult-teen-class': { name: 'Adult/Teen Programs' },
}
export const announcementAudienceOrder = Object.keys(announcementAudiences)
const audienceLabels = { ...programs, ...announcementAudiences }
const audienceOrder = [...announcementAudienceOrder, ...programOrder]

export function announcementsByProgram(announcements, today) {
    const groups = new Map()
    const active = announcements.filter((item) => !item.completed && item.startDate && item.startDate <= today && (!item.endDate || item.endDate >= today))
        .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.id.localeCompare(b.id))
    for (const item of active) {
        const ids = Array.isArray(item.programIds) ? item.programIds : item.programId === 'all' ? programOrder : [item.programId || 'unspecified']
        for (const id of new Set(ids)) {
            if (!groups.has(id)) groups.set(id, { id, name: audienceLabels[id]?.name || (id === 'unspecified' ? 'Program not specified' : item.programName || id), announcements: [] })
            groups.get(id).announcements.push(item)
        }
    }
    return [...groups.values()].sort((a, b) => {
        const rank = (id) => audienceOrder.includes(id) ? audienceOrder.indexOf(id) : audienceOrder.length
        return rank(a.id) - rank(b.id)
    })
}
