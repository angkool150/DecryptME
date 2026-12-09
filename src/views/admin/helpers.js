export { initials } from '../../lib/format.js'

export function cx(...classes) {
    return classes.filter(Boolean).join(' ')
}

export function formatDateTime(value) {
    if (!value) return '—'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return '—'
    return date.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
    })
}

export function formatRelative(value) {
    if (!value) return 'Never'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return 'Never'
    const seconds = Math.round((Date.now() - date.getTime()) / 1000)

    if (seconds < 15) return 'Just now'
    if (seconds < 90) return `${seconds}s ago`
    if (seconds < 3600) return `${Math.round(seconds / 60)}m ago`
    if (seconds < 86400) return `${Math.round(seconds / 3600)}h ago`
    if (seconds < 604800) return `${Math.round(seconds / 86400)}d ago`
    return formatDateTime(value)
}
