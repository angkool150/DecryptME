'use client'

import { useState } from 'react'

// Hole values are measured from the transparent opening inside each frame PNG.
// The picture is placed on top of the frame, inside that opening only.
const RANK_FRAMES = {
    1: {
        src: '/avatar-borders/rank-1.png',
        label: '1st place',
        hole: { left: 21, top: 17, size: 57 },
        ambientClass: 'rank-ambient-fire',
    },
    2: {
        src: '/avatar-borders/rank-2.png',
        label: '2nd place',
        hole: { left: 19, top: 12, size: 61 },
        ambientClass: 'rank-ambient-electric',
    },
    3: {
        src: '/avatar-borders/rank-3.png',
        label: '3rd place',
        hole: { left: 18, top: 12, size: 63 },
        ambientClass: 'rank-ambient-particles',
    },
}

const RANK_PARTICLES = {
    1: [
        { left: '10%', top: '72%', delay: '0s', duration: '1.4s', size: 5 },
        { left: '28%', top: '82%', delay: '0.2s', duration: '1.8s', size: 4 },
        { left: '46%', top: '86%', delay: '0.55s', duration: '1.5s', size: 6 },
        { left: '64%', top: '80%', delay: '0.8s', duration: '1.7s', size: 4 },
        { left: '82%', top: '74%', delay: '1.1s', duration: '1.6s', size: 5 },
        { left: '38%', top: '76%', delay: '1.35s', duration: '1.9s', size: 3 },
        { left: '56%', top: '88%', delay: '0.35s', duration: '1.3s', size: 4 },
        { left: '72%', top: '68%', delay: '1.6s', duration: '2s', size: 3 },
    ],
    2: [
        { left: '8%', top: '30%', delay: '0s', duration: '1.1s', size: 4 },
        { left: '84%', top: '26%', delay: '0.25s', duration: '1s', size: 4 },
        { left: '18%', top: '72%', delay: '0.55s', duration: '1.25s', size: 5 },
        { left: '78%', top: '70%', delay: '0.75s', duration: '1.05s', size: 4 },
        { left: '50%', top: '10%', delay: '0.4s', duration: '1.3s', size: 3 },
        { left: '50%', top: '84%', delay: '0.9s', duration: '1.15s', size: 4 },
        { left: '10%', top: '52%', delay: '1.1s', duration: '1.2s', size: 3 },
        { left: '86%', top: '52%', delay: '1.35s', duration: '1.1s', size: 3 },
    ],
    3: [
        { left: '8%', top: '70%', delay: '0s', duration: '2.8s', size: 5 },
        { left: '84%', top: '62%', delay: '0.3s', duration: '2.4s', size: 4 },
        { left: '20%', top: '18%', delay: '0.6s', duration: '3.1s', size: 4 },
        { left: '74%', top: '16%', delay: '0.9s', duration: '2.7s', size: 5 },
        { left: '48%', top: '86%', delay: '1.2s', duration: '2.3s', size: 4 },
        { left: '90%', top: '42%', delay: '1.5s', duration: '3s', size: 4 },
        { left: '6%', top: '40%', delay: '1.8s', duration: '2.9s', size: 3 },
        { left: '34%', top: '78%', delay: '2.1s', duration: '2.6s', size: 3 },
        { left: '62%', top: '24%', delay: '0.15s', duration: '3.3s', size: 4 },
        { left: '52%', top: '10%', delay: '1.7s', duration: '2.5s', size: 3 },
    ],
}

const RANK_FLAMES = ['left', 'mid', 'right']

const SIZES = {
    sm: { wrap: 'size-8', text: 'text-[9px]', rounded: 'rounded-[4px]' },
    md: { wrap: 'size-10', text: 'text-[10px]', rounded: 'rounded-[6px]' },
    lg: { wrap: 'size-24', text: 'text-2xl', rounded: 'rounded-[12px]' },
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

    return (
        <span
            className={`relative inline-grid shrink-0 place-items-center ${sizeStyle.wrap} ${className}`}
            aria-hidden="true"
        >
            {ambient ? (
                <span className={`rank-ambient ${frame.ambientClass}`}>
                    {rank === 1
                        ? RANK_FLAMES.map((pos) => <span key={pos} className={`rank-flame rank-flame-${pos}`} />)
                        : null}
                    {rank === 2 ? (
                        <>
                            <span className="rank-bolt rank-bolt-a" />
                            <span className="rank-bolt rank-bolt-b" />
                        </>
                    ) : null}
                    {(RANK_PARTICLES[rank] || []).map((p, i) => (
                        <span
                            key={i}
                            className="rank-effect-particle"
                            style={{
                                left: p.left,
                                top: p.top,
                                width: p.size,
                                height: p.size,
                                animationDelay: p.delay,
                                animationDuration: p.duration,
                            }}
                        />
                    ))}
                </span>
            ) : null}

            {/* Profile picture (behind), fitted inside the frame opening */}
            <span
                className={`absolute z-0 grid place-items-center overflow-hidden bg-[#0b120d] font-mono font-semibold text-white/85 ${sizeStyle.rounded} ${sizeStyle.text}`}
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

            {/* Avatar border (front) */}
            <img
                src={frame.src}
                alt=""
                draggable={false}
                className="pointer-events-none absolute inset-0 z-10 h-full w-full select-none object-fill"
            />
        </span>
    )
}
