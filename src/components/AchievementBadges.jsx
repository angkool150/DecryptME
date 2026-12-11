import { useEffect, useState } from 'react'
import { badgeMeta } from '../lib/badges.js'
import { getCachedBadgeColor, loadBadgeColor } from '../lib/badgeColor.js'

const MINI_PARTICLES = {
    ember: [
        { left: '25%', top: '78%', delay: '0s', duration: '1.2s' },
        { left: '70%', top: '72%', delay: '0.35s', duration: '1.4s' },
        { left: '50%', top: '84%', delay: '0.7s', duration: '1.1s' },
    ],
    violet: [
        { left: '20%', top: '28%', delay: '0s', duration: '1.8s' },
        { left: '78%', top: '62%', delay: '0.5s', duration: '2s' },
        { left: '55%', top: '18%', delay: '1s', duration: '1.7s' },
    ],
    electric: [
        { left: '18%', top: '40%', delay: '0s', duration: '0.9s' },
        { left: '78%', top: '35%', delay: '0.3s', duration: '0.8s' },
        { left: '50%', top: '78%', delay: '0.55s', duration: '1s' },
    ],
    gold: [
        { left: '22%', top: '70%', delay: '0s', duration: '1.8s' },
        { left: '76%', top: '30%', delay: '0.5s', duration: '2.1s' },
        { left: '52%', top: '18%', delay: '1s', duration: '1.7s' },
    ],
    signal: [
        { left: '24%', top: '72%', delay: '0s', duration: '1.6s' },
        { left: '74%', top: '28%', delay: '0.45s', duration: '1.9s' },
        { left: '50%', top: '82%', delay: '0.9s', duration: '1.5s' },
    ],
    holy: [
        { left: '20%', top: '68%', delay: '0s', duration: '1.8s' },
        { left: '78%', top: '26%', delay: '0.4s', duration: '2s' },
        { left: '50%', top: '16%', delay: '0.9s', duration: '1.6s' },
    ],
    crimson: [
        { left: '24%', top: '72%', delay: '0s', duration: '1.7s' },
        { left: '74%', top: '30%', delay: '0.5s', duration: '2s' },
        { left: '48%', top: '80%', delay: '1s', duration: '1.5s' },
    ],
    cosmic: [
        { left: '20%', top: '65%', delay: '0s', duration: '2s' },
        { left: '78%', top: '28%', delay: '0.6s', duration: '2.2s' },
        { left: '50%', top: '18%', delay: '1.1s', duration: '1.8s' },
    ],
}

function MiniBadgeFx({ effect, color, glow, soft }) {
    const particles = MINI_PARTICLES[effect] || MINI_PARTICLES.gold
    return (
        <span
            aria-hidden="true"
            className={`badge-mini-fx badge-mini-fx-${effect}`}
            style={{ '--badge-color': color, '--badge-glow': glow, '--badge-soft': soft }}
        >
            <span className="badge-mini-aura" />
            {effect === 'electric' ? <span className="badge-mini-bolt" /> : null}
            {effect === 'cosmic' ? <span className="badge-mini-orbit" /> : null}
            {particles.map((p, i) => (
                <span
                    key={i}
                    className="badge-mini-particle"
                    style={{ left: p.left, top: p.top, animationDelay: p.delay, animationDuration: p.duration }}
                />
            ))}
        </span>
    )
}

export function BadgeIcon({ code, name, size = 'sm', className = '', showLabel = false, fx = false }) {
    const meta = badgeMeta(code)
    const image = meta?.image || `/badges/${String(code || '').toLowerCase()}.webp`
    const label = name || meta?.label || code
    const px =
        size === 'xs'
            ? 'size-5'
            : size === 'podium'
              ? 'size-8 sm:size-9'
              : size === 'md'
                ? 'size-10'
                : size === 'lg'
                  ? 'size-14'
                  : 'size-7 sm:size-8'
    const cached = getCachedBadgeColor(image)
    const [loadedSample, setLoadedSample] = useState(null)
    const sampled = cached || (loadedSample?.image === image ? loadedSample.value : null)

    useEffect(() => {
        let active = true
        if (!image || cached) return undefined
        loadBadgeColor(image).then((value) => {
            if (active && value) setLoadedSample({ image, value })
        })
        return () => { active = false }
    }, [image, cached])

    const color = sampled?.color || meta?.color || '#facc15'
    const glow = sampled?.glow || meta?.glow || 'rgba(250,204,21,0.35)'
    const soft = sampled?.soft || meta?.soft || 'rgba(250,204,21,0.12)'
    const effect = meta?.effect || 'gold'

    return (
        <span
            className={`group/badge relative inline-flex shrink-0 items-center justify-center ${className}`}
            title={label}
            style={fx ? { filter: `drop-shadow(0 0 4px ${glow})` } : undefined}
        >
            {fx ? <MiniBadgeFx effect={effect} color={color} glow={glow} soft={soft} /> : null}
            <img
                src={image}
                alt={label}
                width={64}
                height={64}
                loading="lazy"
                decoding="async"
                draggable={false}
                className={`relative z-[1] ${px} select-none object-contain transition duration-200 group-hover/badge:scale-110 ${fx ? '' : 'drop-shadow-[0_0_6px_rgba(0,0,0,0.45)]'}`}
            />
            {showLabel ? <span className="sr-only">{label}</span> : null}
        </span>
    )
}

export function BadgeStrip({ badges = [], size = 'xs', max = 8, className = '', fx = false }) {
    if (!badges?.length) return null
    const shown = badges.slice(0, max)
    const rest = badges.length - shown.length
    return (
        <span className={`inline-flex flex-wrap items-center gap-2 ${className}`}>
            {shown.map((badge) => (
                <BadgeIcon key={badge.code} code={badge.code} name={badge.name} size={size} fx={fx} />
            ))}
            {rest > 0 ? (
                <span className="font-mono text-[9px] text-muted">+{rest}</span>
            ) : null}
        </span>
    )
}
