'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { apiRequest, getStoredUser, getToken } from '../lib/api.js'
import { borderMeta } from '../lib/avatarBorders.js'
import { badgeMeta } from '../lib/badges.js'
import { getCachedBadgeColor, loadBadgeColor } from '../lib/badgeColor.js'
import { initials } from '../lib/format.js'
import {
    notifyProfileUpdated,
    REWARDS_CHECK_EVENT,
    REWARDS_ENQUEUE_EVENT,
} from '../lib/rewards.js'
import RankAvatar from './RankAvatar.jsx'

function AchievementRewardCard({ reward, queueCount, closing, onContinue }) {
    const meta = badgeMeta(reward.code) || {}
    const image = meta.image || `/badges/${String(reward.code || '').toLowerCase()}.webp`
    const cached = getCachedBadgeColor(image)
    const [loadedSample, setLoadedSample] = useState(null)
    const sampled = cached || (loadedSample?.image === image ? loadedSample.value : null)

    useEffect(() => {
        let active = true
        if (!image || cached) return undefined
        loadBadgeColor(image).then((value) => {
            if (active && value) setLoadedSample({ image, value })
        })
        return () => {
            active = false
        }
    }, [image, cached])

    const color = sampled?.color || meta.color || '#facc15'
    const glow = sampled?.glow || meta.glow || 'rgba(250,204,21,0.5)'
    const soft = sampled?.soft || meta.soft || 'rgba(250,204,21,0.16)'

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reward-modal-title"
            className={`relative w-full max-w-md overflow-hidden rounded-2xl border bg-[#070e0a]/95 p-6 text-center shadow-[0_32px_100px_-20px_rgba(0,0,0,0.95)] backdrop-blur-xl sm:p-8 ${
                closing ? 'reward-modal-exit' : 'reward-modal-enter'
            }`}
            style={{
                borderColor: `color-mix(in srgb, ${color} 45%, transparent)`,
                boxShadow: `0 0 0 1px color-mix(in srgb, ${color} 15%, transparent), 0 0 60px -15px ${glow}, 0 30px 90px -20px rgba(0,0,0,0.95)`,
                '--reward-color': color,
                '--reward-glow': glow,
                '--reward-soft': soft,
            }}
        >
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                    background: `radial-gradient(circle at 50% 28%, ${soft} 0%, transparent 65%)`,
                }}
            />

            <div className="relative">
                <div className="inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em]"
                    style={{
                        borderColor: `color-mix(in srgb, ${color} 40%, transparent)`,
                        background: `color-mix(in srgb, ${color} 12%, transparent)`,
                        color,
                    }}
                >
                    <span aria-hidden="true" className="size-1.5 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${glow}` }} />
                    Achievement Unlocked
                </div>

                <div className="relative mx-auto mt-6 flex size-32 items-center justify-center">
                    <span aria-hidden="true" className="reward-burst-ring" />
                    <span
                        aria-hidden="true"
                        className="absolute inset-2 rounded-full opacity-80 blur-xl"
                        style={{ background: `radial-gradient(circle, ${glow} 0%, transparent 70%)` }}
                    />
                    <img
                        src={image}
                        alt={reward.name}
                        width={112}
                        height={112}
                        decoding="async"
                        draggable={false}
                        className="badge-icon-float relative z-10 size-28 select-none object-contain"
                        style={{ filter: `drop-shadow(0 0 18px ${glow})` }}
                    />
                </div>

                <h2
                    id="reward-modal-title"
                    className="mt-5 text-2xl font-semibold tracking-tight text-white"
                >
                    {reward.name}
                </h2>

                <p className="mt-2 text-sm leading-relaxed text-white/75">
                    {reward.description}
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <span className="rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white/75">
                        Badge · {reward.code}
                    </span>
                    {reward.pointsBonus > 0 ? (
                        <span className="rounded-md border border-neon/35 bg-neon/10 px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-neon">
                            +{reward.pointsBonus} pts bonus
                        </span>
                    ) : null}
                </div>

                <button
                    type="button"
                    onClick={onContinue}
                    className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-xl bg-neon px-5 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#04120a] transition hover:bg-neon-bright active:scale-[0.99]"
                >
                    {queueCount > 1 ? `Claim & Next (${queueCount - 1} more)` : 'Claim Achievement'}
                </button>
            </div>
        </div>
    )
}

function BorderRewardCard({ reward, queueCount, closing, onContinue }) {
    const meta = borderMeta(reward.tier)
    const storedUser = getStoredUser()
    const username = storedUser?.username || 'Operator'
    const avatarUrl = storedUser?.avatar_url || null
    const color = meta?.accent || '#67e8f9'
    const glow = meta?.glow || 'rgba(103, 232, 249, 0.5)'
    const milestonePct = meta?.milestonePct || 45
    const achievedPct = Number(reward.completionPct || milestonePct)

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reward-modal-title"
            className={`relative w-full max-w-md overflow-hidden rounded-2xl border bg-[#070e0a]/95 p-6 text-center shadow-[0_32px_100px_-20px_rgba(0,0,0,0.95)] backdrop-blur-xl sm:p-8 ${
                closing ? 'reward-modal-exit' : 'reward-modal-enter'
            }`}
            style={{
                borderColor: `color-mix(in srgb, ${color} 45%, transparent)`,
                boxShadow: `0 0 0 1px color-mix(in srgb, ${color} 18%, transparent), 0 0 70px -15px ${glow}, 0 30px 90px -20px rgba(0,0,0,0.95)`,
                '--reward-color': color,
                '--reward-glow': glow,
            }}
        >
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                    background: `radial-gradient(circle at 50% 30%, color-mix(in srgb, ${color} 18%, transparent) 0%, transparent 65%)`,
                }}
            />

            <div className="relative">
                <div
                    className="inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em]"
                    style={{
                        borderColor: `color-mix(in srgb, ${color} 45%, transparent)`,
                        background: `color-mix(in srgb, ${color} 14%, transparent)`,
                        color,
                    }}
                >
                    <span aria-hidden="true" className="size-1.5 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${glow}` }} />
                    Avatar Border Unlocked
                </div>

                <div className="relative mx-auto mt-6 flex size-44 items-center justify-center sm:size-48">
                    <span aria-hidden="true" className="reward-burst-ring" />
                    <RankAvatar
                        border={reward.tier}
                        src={avatarUrl}
                        alt={`${username} avatar with ${meta?.title || reward.tier}`}
                        initials={initials(username)}
                        size="xl"
                        ambient
                    />
                </div>

                <h2
                    id="reward-modal-title"
                    className="mt-5 text-2xl font-semibold tracking-tight text-white"
                >
                    {meta?.title || `${reward.tier} Avatar Border`}
                </h2>

                <p className="mt-2 text-sm leading-relaxed text-white/75">
                    You reached the <span className="font-semibold text-white">{milestonePct}%</span> challenge completion milestone ({achievedPct}% decrypted). Your new border is now active across your Navbar, Profile, and Leaderboard!
                </p>

                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                    <span
                        className="rounded-md border px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em]"
                        style={{
                            borderColor: `color-mix(in srgb, ${color} 35%, transparent)`,
                            background: `color-mix(in srgb, ${color} 10%, transparent)`,
                            color,
                        }}
                    >
                        {milestonePct}% Milestone Reached
                    </span>
                    <span className="rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-white/75">
                        Auto-Equipped
                    </span>
                </div>

                <button
                    type="button"
                    onClick={onContinue}
                    className="mt-6 inline-flex h-11 w-full items-center justify-center rounded-xl bg-neon px-5 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#04120a] transition hover:bg-neon-bright active:scale-[0.99]"
                >
                    {queueCount > 1 ? `Equip & Next (${queueCount - 1} more)` : 'Equip & Continue'}
                </button>
            </div>
        </div>
    )
}

export default function RewardOverlay() {
    const [queue, setQueue] = useState([])
    const [closing, setClosing] = useState(false)
    const seenKeysRef = useRef(new Set())
    const ackedKeysRef = useRef(new Set())
    const closeTimerRef = useRef(null)

    const enqueueRewards = useCallback((items) => {
        if (!Array.isArray(items) || !items.length) return
        const fresh = []
        for (const item of items) {
            if (!item?.key || seenKeysRef.current.has(item.key)) continue
            seenKeysRef.current.add(item.key)
            fresh.push(item)
        }
        if (fresh.length) {
            setQueue((prev) => [...prev, ...fresh])
        }
    }, [])

    const fetchPending = useCallback(async () => {
        if (!getToken()) return
        try {
            const data = await apiRequest('/api/users/rewards/pending')
            if (Array.isArray(data?.rewards) && data.rewards.length) {
                enqueueRewards(data.rewards)
            }
        } catch {
            // Non-blocking: ignore transient network errors.
        }
    }, [enqueueRewards])

    useEffect(() => {
        let active = true

        async function loadInitial() {
            if (!getToken()) return
            try {
                const data = await apiRequest('/api/users/rewards/pending')
                if (active && Array.isArray(data?.rewards) && data.rewards.length) {
                    enqueueRewards(data.rewards)
                }
            } catch {
                // Non-blocking: ignore transient network errors.
            }
        }

        loadInitial()

        const onEnqueue = (event) => enqueueRewards(event.detail)
        const onCheck = () => fetchPending()

        window.addEventListener(REWARDS_ENQUEUE_EVENT, onEnqueue)
        window.addEventListener(REWARDS_CHECK_EVENT, onCheck)
        return () => {
            active = false
            window.removeEventListener(REWARDS_ENQUEUE_EVENT, onEnqueue)
            window.removeEventListener(REWARDS_CHECK_EVENT, onCheck)
            if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current)
        }
    }, [enqueueRewards, fetchPending])

    const current = queue[0] || null

    // Acknowledge in PostgreSQL as soon as the reward is shown so refreshing
    // mid-display never replays the same popup.
    useEffect(() => {
        if (!current?.key || ackedKeysRef.current.has(current.key)) return
        ackedKeysRef.current.add(current.key)

        apiRequest('/api/users/rewards/ack', {
            method: 'POST',
            body:
                current.type === 'achievement'
                    ? { type: 'achievement', id: current.id }
                    : { type: 'border', tier: current.tier },
        }).catch(() => {
            // Allow retry on next session if ack fails due to offline network.
            ackedKeysRef.current.delete(current.key)
        })

        if (current.type === 'border') {
            notifyProfileUpdated()
        }
    }, [current])

    const handleContinue = useCallback(() => {
        if (closing) return
        setClosing(true)
        closeTimerRef.current = window.setTimeout(() => {
            setQueue((prev) => prev.slice(1))
            setClosing(false)
        }, 220)
    }, [closing])

    useEffect(() => {
        if (!current) return undefined
        const onKeyDown = (event) => {
            if (event.key === 'Escape') handleContinue()
        }
        window.addEventListener('keydown', onKeyDown)
        return () => window.removeEventListener('keydown', onKeyDown)
    }, [current, handleContinue])

    if (!current || typeof document === 'undefined') return null

    return createPortal(
        <div
            className="fixed inset-0 z-[130] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
            onClick={(event) => {
                if (event.target === event.currentTarget) handleContinue()
            }}
        >
            {current.type === 'border' ? (
                <BorderRewardCard
                    key={current.key}
                    reward={current}
                    queueCount={queue.length}
                    closing={closing}
                    onContinue={handleContinue}
                />
            ) : (
                <AchievementRewardCard
                    key={current.key}
                    reward={current}
                    queueCount={queue.length}
                    closing={closing}
                    onContinue={handleContinue}
                />
            )}
        </div>,
        document.body
    )
}
