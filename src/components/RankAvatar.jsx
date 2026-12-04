'use client'

import { useState } from 'react'

const RANK_STYLES = {
    1: {
        ring: 'from-amber-100 via-yellow-400 to-amber-700 shadow-[0_0_0_1px_rgba(251,191,36,0.55),0_0_28px_rgba(251,191,36,0.35),0_0_60px_rgba(251,191,36,0.12)]',
        plate: 'bg-[linear-gradient(180deg,rgba(66,45,7,0.95),rgba(18,12,4,0.98))]',
        innerBorder: 'border-amber-200/35',
        text: 'text-amber-100',
        badge: 'border-amber-200/70 bg-[linear-gradient(180deg,#4a3410,#1f1505)] text-amber-100 shadow-[0_0_14px_rgba(251,191,36,0.35)]',
        accent: 'bg-amber-200/90',
        scan: 'from-amber-100/0 via-amber-100/18 to-amber-100/0',
        label: '1ST',
    },
    2: {
        ring: 'from-slate-50 via-slate-300 to-slate-600 shadow-[0_0_0_1px_rgba(226,232,240,0.5),0_0_26px_rgba(203,213,225,0.28),0_0_55px_rgba(148,163,184,0.10)]',
        plate: 'bg-[linear-gradient(180deg,rgba(45,52,61,0.95),rgba(12,15,18,0.98))]',
        innerBorder: 'border-slate-100/35',
        text: 'text-slate-100',
        badge: 'border-slate-200/70 bg-[linear-gradient(180deg,#3a424d,#171c22)] text-slate-100 shadow-[0_0_14px_rgba(226,232,240,0.25)]',
        accent: 'bg-slate-100/90',
        scan: 'from-white/0 via-white/14 to-white/0',
        label: '2ND',
    },
    3: {
        ring: 'from-orange-100 via-orange-400 to-amber-800 shadow-[0_0_0_1px_rgba(251,146,60,0.55),0_0_26px_rgba(251,146,60,0.28),0_0_55px_rgba(194,65,12,0.10)]',
        plate: 'bg-[linear-gradient(180deg,rgba(72,34,14,0.95),rgba(20,10,6,0.98))]',
        innerBorder: 'border-orange-200/35',
        text: 'text-orange-100',
        badge: 'border-orange-300/70 bg-[linear-gradient(180deg,#5a2a12,#221008)] text-orange-100 shadow-[0_0_14px_rgba(251,146,60,0.28)]',
        accent: 'bg-orange-200/90',
        scan: 'from-orange-100/0 via-orange-100/16 to-orange-100/0',
        label: '3RD',
    },
}

const SIZES = {
    sm: {
        wrap: 'size-8',
        text: 'text-[9px]',
        notch: '10px',
        inset: 'inset-[2px]',
        corner: 'h-2 w-[2px]',
        cornerH: 'h-[2px] w-2',
        badge: 'min-w-[18px] px-1 py-px text-[6px]',
        badgeOffset: '-bottom-1.5 -right-1.5',
        topOffset: '-right-1.5 -top-1.5',
    },
    md: {
        wrap: 'size-10',
        text: 'text-[10px]',
        notch: '12px',
        inset: 'inset-[2px]',
        corner: 'h-2.5 w-[2px]',
        cornerH: 'h-[2px] w-2.5',
        badge: 'min-w-[22px] px-1 py-px text-[7px]',
        badgeOffset: '-bottom-1.5 -right-1.5',
        topOffset: '-right-1.5 -top-1.5',
    },
    lg: {
        wrap: 'size-20',
        text: 'text-2xl',
        notch: '18px',
        inset: 'inset-[3px]',
        corner: 'h-4 w-[3px]',
        cornerH: 'h-[3px] w-4',
        badge: 'min-w-[34px] px-1.5 py-0.5 text-[9px]',
        badgeOffset: '-bottom-2 -right-1',
        topOffset: '-right-1 -top-2',
    },
}

function AvatarImage({ src, alt, className, fallback }) {
    const [failed, setFailed] = useState(false)
    if (!src || failed) return fallback
    return <img src={src} alt={alt} onError={() => setFailed(true)} className={className} />
}

export default function RankAvatar({
    rank,
    src,
    alt,
    initials,
    size = 'md',
    badgePosition = 'bottom-right',
    className = '',
}) {
    const style = RANK_STYLES[Number(rank)]
    const sizeStyle = SIZES[size] || SIZES.md

    if (!style) {
        return (
            <span
                aria-hidden="true"
                className={`grid shrink-0 place-items-center overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.03] font-mono font-semibold text-white/75 ${sizeStyle.wrap} ${sizeStyle.text} ${className}`}
            >
                <AvatarImage
                    src={src}
                    alt={alt}
                    className="h-full w-full object-cover"
                    fallback={initials}
                />
            </span>
        )
    }

    const clip = {
        clipPath: `polygon(${sizeStyle.notch} 0, calc(100% - ${sizeStyle.notch}) 0, 100% ${sizeStyle.notch}, 100% calc(100% - ${sizeStyle.notch}), calc(100% - ${sizeStyle.notch}) 100%, ${sizeStyle.notch} 100%, 0 calc(100% - ${sizeStyle.notch}), 0 ${sizeStyle.notch})`,
    }
    const badgePos = badgePosition === 'top-right' ? sizeStyle.topOffset : sizeStyle.badgeOffset

    return (
        <span className={`relative inline-grid shrink-0 ${sizeStyle.wrap} ${className}`} aria-hidden="true">
            {/* outer metallic ring */}
            <span
                className={`absolute inset-0 bg-gradient-to-br ${style.ring}`}
                style={clip}
            />
            {/* inner plate */}
            <span
                className={`absolute ${sizeStyle.inset} grid place-items-center overflow-hidden border font-mono font-semibold ${style.plate} ${style.innerBorder} ${style.text}`}
                style={clip}
            >
                <AvatarImage
                    src={src}
                    alt={alt}
                    className="h-full w-full object-cover opacity-[0.96] saturate-[0.9]"
                    fallback={initials}
                />
                {/* diagonal sheen */}
                <span className={`pointer-events-none absolute -inset-x-2 top-0 h-1/2 -skew-y-12 bg-gradient-to-b ${style.scan}`} />
                {/* bottom vignette */}
                <span className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/45 to-transparent" />
            </span>

            {/* corner accents */}
            <span className={`pointer-events-none absolute left-[3px] top-[3px] ${style.corner} ${style.accent} opacity-90`} />
            <span className={`pointer-events-none absolute left-[3px] top-[3px] ${style.cornerH} ${style.accent} opacity-90`} />
            <span className={`pointer-events-none absolute right-[3px] top-[3px] ${style.corner} ${style.accent} opacity-90`} />
            <span className={`pointer-events-none absolute right-[3px] top-[3px] ${style.cornerH} ${style.accent} opacity-90`} />
            <span className={`pointer-events-none absolute bottom-[3px] left-[3px] ${style.corner} ${style.accent} opacity-90`} />
            <span className={`pointer-events-none absolute bottom-[3px] left-[3px] ${style.cornerH} ${style.accent} opacity-90`} />
            <span className={`pointer-events-none absolute bottom-[3px] right-[3px] ${style.corner} ${style.accent} opacity-90`} />
            <span className={`pointer-events-none absolute bottom-[3px] right-[3px] ${style.cornerH} ${style.accent} opacity-90`} />

            {/* rank badge plate */}
            <span
                className={`absolute ${badgePos} rounded-[4px] border text-center font-mono font-bold uppercase tracking-[0.12em] ${style.badge} ${sizeStyle.badge}`}
            >
                {style.label}
            </span>
        </span>
    )
}
