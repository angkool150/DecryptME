'use client'

import { useState } from 'react'

// Hole values are measured from the transparent opening inside each frame PNG.
// The picture is placed on top of the frame, inside that opening only.
const RANK_FRAMES = {
    1: {
        src: '/avatar-borders/rank-1.png',
        label: '1st place',
        hole: { left: 21, top: 17, size: 57 },
    },
    2: {
        src: '/avatar-borders/rank-2.png',
        label: '2nd place',
        hole: { left: 19, top: 12, size: 61 },
    },
    3: {
        src: '/avatar-borders/rank-3.png',
        label: '3rd place',
        hole: { left: 18, top: 12, size: 63 },
    },
}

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
