export const BADGE_META = {
    FF: {
        image: '/badges/ff.webp',
        label: 'First Flag',
        effect: 'ember',
        color: '#ffb454',
        glow: 'rgba(255,180,84,0.45)',
        soft: 'rgba(255,180,84,0.14)',
    },
    CR: {
        image: '/badges/cr.webp',
        label: 'Crypto Mind',
        effect: 'violet',
        color: '#c084fc',
        glow: 'rgba(192,132,252,0.45)',
        soft: 'rgba(192,132,252,0.14)',
    },
    FO: {
        image: '/badges/fo.webp',
        label: 'Forensic Eye',
        effect: 'electric',
        color: '#67e8f9',
        glow: 'rgba(103,232,249,0.45)',
        soft: 'rgba(103,232,249,0.14)',
    },
    T100: {
        image: '/badges/t100.webp',
        label: 'Top 100',
        effect: 'gold',
        color: '#facc15',
        glow: 'rgba(250,204,21,0.45)',
        soft: 'rgba(250,204,21,0.14)',
    },
    H4G: {
        image: '/badges/h4g.webp',
        label: 'Hack 4 the GOV',
        effect: 'signal',
        color: '#4ade80',
        glow: 'rgba(74,222,128,0.45)',
        soft: 'rgba(74,222,128,0.14)',
    },
    CGOD: {
        image: '/badges/cgod.webp',
        label: 'Cryptography GOD',
        effect: 'holy',
        color: '#ffd36a',
        glow: 'rgba(255,211,106,0.5)',
        soft: 'rgba(255,211,106,0.16)',
    },
    FM: {
        image: '/badges/fm.webp',
        label: 'Forensics Maniac',
        effect: 'crimson',
        color: '#fb7185',
        glow: 'rgba(251,113,133,0.45)',
        soft: 'rgba(251,113,133,0.14)',
    },
    ORB1T: {
        image: '/badges/orb1t.webp',
        label: 'Welcome to ORB1T',
        effect: 'cosmic',
        color: '#a78bfa',
        glow: 'rgba(167,139,250,0.5)',
        soft: 'rgba(167,139,250,0.16)',
    },
}

export function badgeMeta(code) {
    return BADGE_META[String(code || '').toUpperCase()] || null
}

export function badgeImage(code) {
    return badgeMeta(code)?.image || null
}
