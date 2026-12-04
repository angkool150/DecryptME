// Shared display formatting helpers.

export function initials(name = '') {
    return String(name).slice(0, 2).toUpperCase() || 'OP'
}

export function formatNumber(value, locale) {
    return Number(value || 0).toLocaleString(locale)
}

const RANK_FRAME_CLASSES = {
    1: {
        frame: 'border-amber-300/70 shadow-[0_0_0_2px_rgba(252,211,77,0.15),0_0_22px_rgba(252,211,77,0.35)]',
        badge: 'border-amber-300/40 bg-amber-300/15 text-amber-200',
        label: 'border-amber-300/25 bg-amber-300/[0.08] text-amber-200',
    },
    2: {
        frame: 'border-slate-200/60 shadow-[0_0_0_2px_rgba(226,232,240,0.12),0_0_20px_rgba(226,232,240,0.25)]',
        badge: 'border-slate-200/40 bg-slate-200/15 text-slate-100',
        label: 'border-slate-200/25 bg-slate-200/[0.08] text-slate-100',
    },
    3: {
        frame: 'border-orange-400/60 shadow-[0_0_0_2px_rgba(251,146,60,0.12),0_0_20px_rgba(251,146,60,0.25)]',
        badge: 'border-orange-400/40 bg-orange-400/15 text-orange-200',
        label: 'border-orange-400/25 bg-orange-400/[0.08] text-orange-200',
    },
}

export function rankFrame(rank) {
    const position = Number(rank)
    return RANK_FRAME_CLASSES[position] || null
}
