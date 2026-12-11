'use client'

import { useEffect, useMemo, useState } from 'react'
import { apiRequest, getStoredUser } from '../lib/api.js'
import { formatNumber, initials } from '../lib/format.js'
import RankAvatar from '../components/RankAvatar.jsx'
import { BadgeStrip } from '../components/AchievementBadges.jsx'
import { ViewError, ViewLoading } from '../components/ViewState.jsx'

function mapPlayerRow(row) {
    return {
        rank: Number(row.rank_position),
        name: row.username,
        userId: row.user_id,
        initials: initials(row.username),
        avatarUrl: row.avatar_url || null,
        avatarBorder: row.avatar_border || null,
        completionPct: Number(row.completion_pct || 0),
        points: Number(row.points),
        solved: Number(row.solved_challenges),
        badges: Array.isArray(row.badges) ? row.badges : [],
    }
}

function Leaderboard() {
    const [players, setPlayers] = useState([])
    const [myRank, setMyRank] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)

    useEffect(() => {
        let active = true

        async function fetchLeaderboard() {
            try {
                setLoading(true)
                const data = await apiRequest('/api/leaderboard?limit=50', {
                    errorMessage: 'Failed to load leaderboard from database',
                    includeServerError: false,
                })
                if (!active) return

                const mapped = (data.leaderboard || []).map(mapPlayerRow)
                setPlayers(mapped)

                const me = data.my_rank || data.me
                if (me) {
                    setMyRank(mapPlayerRow(me))
                }
            } catch (err) {
                if (active) setError(err.message)
            } finally {
                if (active) setLoading(false)
            }
        }

        fetchLeaderboard()
        return () => {
            active = false
        }
    }, [])

    const rankCounts = useMemo(() => {
        const counts = new Map()
        for (const p of players) {
            counts.set(p.rank, (counts.get(p.rank) || 0) + 1)
        }
        return counts
    }, [players])

    // Fair podium: include every operator who genuinely holds Rank 1, 2, or 3.
    const podiumPlayers = useMemo(
        () => players.filter((player) => Number.isFinite(player.rank) && player.rank >= 1 && player.rank <= 3),
        [players]
    )

    const podiumGridClass =
        podiumPlayers.length === 1
            ? 'sm:grid-cols-1 max-w-md'
            : podiumPlayers.length === 2
              ? 'sm:grid-cols-2'
              : 'sm:grid-cols-3'

    const storedUser = getStoredUser()
    const currentUserId = storedUser ? storedUser.id : null

    return (
        <main className="relative z-10 mx-auto w-full max-w-[1360px] flex-1 px-5 pb-14 pt-7 sm:px-8 lg:pt-9">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-neon/75">
                        Global standings
                    </p>
                    <h1 className="mt-2 text-[24px] font-semibold tracking-[-0.025em] text-white sm:text-[28px]">
                        Leaderboard
                    </h1>
                    <p className="mt-1.5 max-w-xl text-[12px] text-muted sm:text-[13px]">
                        Operators ranked by total points earned across every DecryptMe challenge.
                    </p>
                </div>

                <div className="flex items-center gap-2.5 rounded-full border border-white/[0.07] bg-white/[0.02] px-3 py-1.5">
                    <span aria-hidden="true" className="animate-pulse-dot size-1.5 rounded-full bg-neon" />
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-white/70">
                        Live standings
                    </span>
                    <span aria-hidden="true" className="h-3 w-px bg-white/10" />
                    <span className="font-mono text-[9px] text-muted">
                        {players.length} {players.length === 1 ? 'operator' : 'operators'}
                    </span>
                </div>
            </div>

            {loading && <ViewLoading className="mt-12 h-32" message="Loading standings from database…" />}

            {error && <ViewError className="mt-6" message={`Failed to load leaderboard: ${error}`} />}

            {!loading && !error && (
                <>
                    {podiumPlayers.length > 0 && (
                        <section aria-label="Top operators" className={`mt-6 grid gap-3 ${podiumGridClass}`}>
                            <h2 className="sr-only">Top operators</h2>
                            {podiumPlayers.map((player) => (
                                <PodiumCard
                                    key={player.userId}
                                    player={player}
                                    isTied={(rankCounts.get(player.rank) || 0) > 1}
                                />
                            ))}
                        </section>
                    )}

                    <section
                        aria-labelledby="rankings-heading"
                        className="mt-4 rounded-2xl border border-white/[0.07] bg-[#080d0a]/80 backdrop-blur-sm"
                    >
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-4 sm:px-5">
                            <div>
                                <h2 id="rankings-heading" className="text-[14px] font-semibold text-white">
                                    Global rankings
                                </h2>
                                <p className="mt-1 text-[11px] text-muted">
                                    Points synced directly from database. Tied scores share equal rank.
                                </p>
                            </div>
                            <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
                                All time
                            </span>
                        </div>

                        <ol aria-label="Operator rankings">
                            {players.map((player) => (
                                <RankRow
                                    key={player.userId}
                                    player={player}
                                    isYou={player.userId === currentUserId}
                                    isTied={(rankCounts.get(player.rank) || 0) > 1}
                                />
                            ))}
                            {myRank && !players.some((p) => p.userId === currentUserId) && (
                                <RankRow
                                    key={`me-${myRank.userId}`}
                                    player={myRank}
                                    isYou
                                    isTied={(rankCounts.get(myRank.rank) || 0) > 1}
                                />
                            )}
                        </ol>
                    </section>
                </>
            )}
        </main>
    )
}

function PodiumCard({ player, isTied = false }) {
    const isLeader = player.rank === 1

    return (
        <article
            className={`relative rounded-2xl border p-4 backdrop-blur-sm sm:p-5 ${
                isLeader
                    ? 'border-neon/30 bg-neon/[0.045] shadow-[0_0_50px_-20px_rgba(115,247,109,0.35)]'
                    : 'border-white/[0.07] bg-[#080d0a]/80'
            }`}
        >
            {isLeader ? (
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_120%_at_100%_0%,rgba(115,247,109,0.12),transparent_60%)]"
                />
            ) : null}

            <div className="relative flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                    <span
                        className={`font-mono text-[9px] uppercase tracking-[0.16em] ${
                            isLeader ? 'text-neon' : 'text-muted'
                        }`}
                    >
                        Rank {String(player.rank).padStart(2, '0')}
                    </span>
                    {isTied ? (
                        <span className="rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-white/75">
                            Tied
                        </span>
                    ) : null}
                </div>
                {isLeader ? (
                    <span className="rounded-full border border-neon/25 bg-neon/[0.08] px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.14em] text-neon">
                        {isTied ? 'Co-Leader' : 'Leader'}
                    </span>
                ) : null}
            </div>

            <div className="relative mt-4 flex items-center gap-3.5 lg:gap-4">
                {player.avatarBorder ? (
                    <RankAvatar
                        border={player.avatarBorder}
                        src={player.avatarUrl}
                        alt={`${player.name} profile picture`}
                        initials={player.initials}
                        size="podium"
                        ambient
                    />
                ) : (
                    <span
                        aria-hidden="true"
                        className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.03] font-mono text-sm font-semibold text-white/80 lg:size-16 lg:text-base"
                    >
                        {player.avatarUrl ? (
                            <AvatarImage
                                src={player.avatarUrl}
                                alt={`${player.name} profile picture`}
                                className="size-full object-cover"
                                fallback={player.initials}
                            />
                        ) : (
                            player.initials
                        )}
                    </span>
                )}
                <div className="min-w-0">
                    <h3 className="truncate text-[13px] font-medium text-white">{player.name}</h3>
                    <p className="mt-0.5 font-mono text-[9px] text-muted">
                        {player.solved} {player.solved === 1 ? 'challenge' : 'challenges'} solved
                    </p>
                    {player.badges?.length ? <BadgeStrip badges={player.badges} size="podium" fx className="mt-2.5" /> : null}
                </div>
            </div>

            <div className="relative mt-5 flex items-end justify-between gap-3">
                <p className="text-[22px] font-semibold leading-none tracking-tight text-white">
                    {formatNumber(player.points)}
                    <span className="ml-1 font-mono text-[9px] uppercase tracking-[0.12em] text-muted">
                        pts
                    </span>
                </p>
            </div>
        </article>
    )
}

function RankRow({ player, isYou = false, isTied = false }) {
    return (
        <li
            aria-label={isYou ? 'Your position' : undefined}
            className={`flex items-center gap-3.5 px-3 py-3.5 sm:gap-4 sm:px-5 ${
                isYou
                    ? 'border-t border-neon/20 bg-neon/[0.045]'
                    : 'border-t border-white/[0.05] first:border-t-0'
            }`}
        >
            <div className="flex w-12 shrink-0 flex-col items-start">
                <span
                    className={`font-mono text-[10px] ${
                        player.rank <= 3 ? 'text-neon' : 'text-muted'
                    } ${isYou ? 'text-neon' : ''}`}
                >
                    #{player.rank}
                </span>
                {isTied ? (
                    <span className="mt-0.5 rounded border border-white/15 bg-white/[0.05] px-1 py-px font-mono text-[7px] uppercase tracking-[0.1em] text-white/65">
                        Tied
                    </span>
                ) : null}
            </div>

            <div className="flex w-14 shrink-0 items-center justify-center sm:w-16">
                {player.avatarBorder ? (
                    <RankAvatar
                        border={player.avatarBorder}
                        src={player.avatarUrl}
                        alt={`${player.name} profile picture`}
                        initials={player.initials}
                        size="row"
                        ambient
                    />
                ) : (
                    <span
                        aria-hidden="true"
                        className={`grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl border font-mono text-[11px] font-semibold sm:size-12 ${
                            isYou
                                ? 'border-neon/25 bg-neon/10 text-neon'
                                : 'border-white/[0.07] bg-white/[0.025] text-white/65'
                        }`}
                    >
                        {player.avatarUrl ? (
                            <AvatarImage
                                src={player.avatarUrl}
                                alt={`${player.name} profile picture`}
                                className="size-full rounded-xl object-cover"
                                fallback={player.initials}
                            />
                        ) : (
                            player.initials
                        )}
                    </span>
                )}
            </div>

            <div className="min-w-0 flex-1">
                <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <p className="truncate text-[12.5px] font-medium text-white">{player.name}</p>
                    {isYou ? (
                        <span className="rounded border border-neon/25 bg-neon/10 px-1.5 py-0.5 font-mono text-[8px] uppercase tracking-[0.1em] text-neon">
                            You
                        </span>
                    ) : null}
                    {player.badges?.length ? <BadgeStrip badges={player.badges} size="sm" fx className="min-w-0" /> : null}
                </div>
                <p className="mt-0.5 truncate font-mono text-[9px] text-muted">
                    {player.solved} solved
                </p>
            </div>

            <div className="shrink-0 text-right">
                <p className={`font-mono text-[12px] ${isYou ? 'text-neon' : 'text-white/85'}`}>
                    {formatNumber(player.points)}
                </p>
                <p className="mt-0.5 font-mono text-[8px] uppercase tracking-[0.12em] text-muted">
                    points
                </p>
            </div>
        </li>
    )
}

function AvatarImage({ src, alt, className, fallback }) {
    const [failed, setFailed] = useState(false)
    if (failed) return fallback
    return <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} className={className} />
}

export default Leaderboard
