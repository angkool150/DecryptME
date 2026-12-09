'use client'

import { useState } from 'react'

// Top-3 avatar borders. Hole values are measured from the transparent opening
// inside each 500x500 frame PNG (percent of the frame). The picture sits behind
// the frame, so it may extend under the opaque border but never past it.
// Effect styles live in app/globals.css under "Rank avatar borders".
const RANK_FRAMES = {
    1: {
        tier: 'elite',
        src: '/avatar-borders/elite.png',
        label: 'Elite',
        hole: { left: 22, top: 21.4, size: 55.8 },
    },
    2: {
        tier: 'operative',
        src: '/avatar-borders/operative.png',
        label: 'Operative',
        hole: { left: 17.4, top: 19, size: 65.2 },
    },
    3: {
        tier: 'recruit',
        src: '/avatar-borders/recruit.png',
        label: 'Recruit',
        hole: { left: 16.4, top: 17.2, size: 67 },
    },
}

// Elite: light glints on the cyber-wing blade tips.
const ELITE_GLINTS = [
    { left: '8%', top: '7%', delay: '0s' },
    { left: '92.5%', top: '7%', delay: '1.8s' },
    { left: '4%', top: '30%', delay: '0.9s' },
    { left: '96%', top: '30%', delay: '2.7s' },
    { left: '18.5%', top: '77%', delay: '1.35s' },
    { left: '81.5%', top: '77%', delay: '0.45s' },
]

// Elite: binary digits drifting up the outer edges.
const ELITE_BINARY = [
    { char: '1', left: '1%', top: '78%', delay: '0s', duration: '3.4s' },
    { char: '0', left: '93%', top: '72%', delay: '0.6s', duration: '3.1s' },
    { char: '0', left: '5%', top: '60%', delay: '1.3s', duration: '3.6s' },
    { char: '1', left: '96%', top: '58%', delay: '1.9s', duration: '3.3s' },
    { char: '1', left: '-2%', top: '45%', delay: '2.4s', duration: '3s' },
    { char: '0', left: '99%', top: '42%', delay: '2.9s', duration: '3.5s' },
]

// Operative: neon plasma flame tongues along the bottom and outer sides.
const OPERATIVE_FLAMES = [
    { l: '-3%', b: '30%', w: '15%', h: '32%', c: '#a855f7', d: '0.8s' },
    { l: '2%', b: '12%', w: '18%', h: '36%', c: '#22d3ee', d: '0.65s' },
    { l: '14%', b: '2%', w: '17%', h: '28%', c: '#4ade80', d: '0.9s' },
    { l: '69%', b: '2%', w: '17%', h: '28%', c: '#4ade80', d: '0.75s' },
    { l: '80%', b: '12%', w: '18%', h: '36%', c: '#22d3ee', d: '0.7s' },
    { l: '88%', b: '30%', w: '15%', h: '32%', c: '#a855f7', d: '0.85s' },
]

const OPERATIVE_SPARKS = [
    { left: '8%', top: '70%', c: '#c084fc', dx: '-3cqw', delay: '0s', duration: '1.6s' },
    { left: '92%', top: '66%', c: '#67e8f9', dx: '3cqw', delay: '0.4s', duration: '1.8s' },
    { left: '18%', top: '86%', c: '#4ade80', dx: '-2cqw', delay: '0.8s', duration: '1.5s' },
    { left: '82%', top: '84%', c: '#c084fc', dx: '2cqw', delay: '1.1s', duration: '1.7s' },
    { left: '4%', top: '50%', c: '#67e8f9', dx: '-2cqw', delay: '1.4s', duration: '1.9s' },
    { left: '96%', top: '48%', c: '#4ade80', dx: '2cqw', delay: '0.2s', duration: '1.6s' },
]

// Recruit: circuit routes in frame coordinates (viewBox 0 0 500 500), drawn
// from the bottom circuit-node glyph, through the side channels, into the banner.
const RECRUIT_TRACES = [
    'M250 482 V425 H110 L62 395 V125 L105 78 H168',
    'M250 482 V425 H390 L438 395 V125 L395 78 H332',
]

const SIZES = {
    sm: { wrap: 'size-8', text: 'text-[9px]', rounded: 'rounded-[4px]' },
    md: { wrap: 'size-10', text: 'text-[10px]', rounded: 'rounded-[6px]' },
    row: { wrap: 'size-14 sm:size-16', text: 'text-xs sm:text-sm', rounded: 'rounded-[8px]' },
    podium: { wrap: 'size-16 lg:size-20', text: 'text-sm lg:text-base', rounded: 'rounded-[10px]' },
    lg: { wrap: 'size-24', text: 'text-2xl', rounded: 'rounded-[12px]' },
}

function AvatarImage({ src, alt, className, fallback }) {
    const [failed, setFailed] = useState(false)
    if (!src || failed) return fallback
    return <img src={src} alt={alt} onError={() => setFailed(true)} className={className} />
}

function EliteBack() {
    return (
        <span className="rank-fx rank-fx-back">
            <span className="rank-elite-plasma rank-elite-plasma-l" />
            <span className="rank-elite-plasma rank-elite-plasma-r" />
            <span className="rank-blur rank-elite-aura">
                <span className="rank-shape" />
                <span className="rank-shape" />
            </span>
        </span>
    )
}

function EliteFront() {
    return (
        <span className="rank-fx rank-fx-front">
            {ELITE_GLINTS.map((g, i) => (
                <span key={i} className="rank-glint" style={{ left: g.left, top: g.top, animationDelay: g.delay }} />
            ))}
            <span className="rank-dot rank-elite-eyes" />
            <span className="rank-dot rank-elite-chip-glow" />
            <span className="rank-shape rank-elite-chip" />
            <span className="rank-shape rank-elite-glitch rank-elite-glitch-a" />
            <span className="rank-shape rank-elite-glitch rank-elite-glitch-b" />
            <span className="rank-shape rank-elite-shimmer" />
            {ELITE_BINARY.map((b, i) => (
                <span
                    key={i}
                    className="rank-binary"
                    style={{ left: b.left, top: b.top, animationDelay: b.delay, animationDuration: b.duration }}
                >
                    {b.char}
                </span>
            ))}
        </span>
    )
}

function OperativeBack() {
    return (
        <span className="rank-fx rank-fx-back">
            <span className="rank-blur rank-op-glow">
                <span className="rank-shape" />
            </span>
            {OPERATIVE_FLAMES.map((f, i) => (
                <span
                    key={i}
                    className="rank-op-flame"
                    style={{ '--l': f.l, '--b': f.b, '--w': f.w, '--h': f.h, '--c': f.c, '--d': f.d }}
                />
            ))}
        </span>
    )
}

function OperativeFront() {
    return (
        <span className="rank-fx rank-fx-front">
            <span className="rank-shape rank-op-flicker" />
            {OPERATIVE_SPARKS.map((s, i) => (
                <span
                    key={i}
                    className="rank-dot rank-spark"
                    style={{
                        left: s.left,
                        top: s.top,
                        '--c': s.c,
                        '--dx': s.dx,
                        animationDelay: s.delay,
                        animationDuration: s.duration,
                    }}
                />
            ))}
            <span className="rank-dot rank-op-crest" />
            <span className="rank-dot rank-op-eye" style={{ left: '49%' }} />
            <span className="rank-dot rank-op-eye" style={{ left: '53.4%' }} />
            <span className="rank-fx rank-op-scan" />
        </span>
    )
}

function RecruitBack() {
    return (
        <span className="rank-fx rank-fx-back">
            <span className="rank-blur rank-recruit-rim">
                <span className="rank-shape" />
            </span>
        </span>
    )
}

function RecruitFront() {
    return (
        <span className="rank-fx rank-fx-front">
            <span className="rank-shape rank-recruit-edge" />
            <svg className="rank-circuit" viewBox="0 0 500 500" aria-hidden="true" focusable="false">
                {RECRUIT_TRACES.map((d) => (
                    <path key={`c-${d}`} className="rank-trace-cyan" d={d} pathLength="100" />
                ))}
                {RECRUIT_TRACES.map((d) => (
                    <path key={`g-${d}`} className="rank-trace-green" d={d} pathLength="100" />
                ))}
            </svg>
            <span className="rank-dot rank-recruit-node" />
            <span className="rank-shape rank-recruit-text" />
        </span>
    )
}

const TIER_FX = {
    elite: { Back: EliteBack, Front: EliteFront },
    operative: { Back: OperativeBack, Front: OperativeFront },
    recruit: { Back: RecruitBack, Front: RecruitFront },
}

export default function RankAvatar({
    rank,
    src,
    alt,
    initials,
    size = 'md',
    ambient = false,
    className = '',
}) {
    const frame = RANK_FRAMES[Number(rank)]
    const sizeStyle = SIZES[size] || SIZES.md

    if (!frame) {
        return (
            <span
                aria-hidden="true"
                className={`grid shrink-0 place-items-center overflow-hidden border border-white/[0.08] bg-white/[0.03] font-mono font-semibold text-white/75 ${sizeStyle.wrap} ${sizeStyle.rounded} ${sizeStyle.text} ${className}`}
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

    const fx = ambient ? TIER_FX[frame.tier] : null

    return (
        <span
            className={`rank-frame rank-frame-${frame.tier} relative inline-grid shrink-0 place-items-center ${sizeStyle.wrap} ${className}`}
            style={{ '--rank-frame': `url("${frame.src}")` }}
            title={frame.label}
            aria-hidden="true"
        >
            {fx ? <fx.Back /> : null}

            {/* Profile picture (behind the frame), fitted inside the frame opening */}
            <span
                className={`absolute z-[1] grid place-items-center overflow-hidden bg-[#0b120d] font-mono font-semibold text-white/85 ${sizeStyle.text}`}
                style={{
                    left: `${frame.hole.left}%`,
                    top: `${frame.hole.top}%`,
                    width: `${frame.hole.size}%`,
                    height: `${frame.hole.size}%`,
                }}
            >
                <AvatarImage
                    src={src}
                    alt={alt}
                    className="h-full w-full object-cover"
                    fallback={initials}
                />
            </span>

            {/* Avatar border */}
            <img
                src={frame.src}
                alt=""
                draggable={false}
                className="pointer-events-none absolute inset-0 z-10 h-full w-full select-none object-fill"
            />

            {fx ? <fx.Front /> : null}
        </span>
    )
}
