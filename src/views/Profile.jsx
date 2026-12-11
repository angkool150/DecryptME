'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { apiRequest, getStoredUser, getToken, readJson, setStoredUser } from '../lib/api.js'
import { formatNumber, initials } from '../lib/format.js'
import { badgeMeta } from '../lib/badges.js'
import { getCachedBadgeColor, loadBadgeColor } from '../lib/badgeColor.js'
import { ViewError, ViewLoading } from '../components/ViewState.jsx'
import RankAvatar from '../components/RankAvatar.jsx'

function Profile() {
    const [profileData, setProfileData] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [notice, setNotice] = useState('')
    const [avatarBusy, setAvatarBusy] = useState(false)
    const [editingName, setEditingName] = useState(false)
    const [nameDraft, setNameDraft] = useState('')
    const [nameBusy, setNameBusy] = useState(false)
    const avatarInputRef = useRef(null)
    const storedUser = getStoredUser()
    const isAdminAccount = storedUser?.account === 'admin' || storedUser?.role === 'admin'

    useEffect(() => {
        let active = true

        async function fetchProfile() {
            const currentStoredUser = getStoredUser()
            const currentIsAdmin = currentStoredUser?.account === 'admin' || currentStoredUser?.role === 'admin'

            try {
                const data = await apiRequest('/api/users/me', {
                    errorMessage: 'Failed to load operator profile',
                    includeServerError: false,
                })
                if (!active) return
                setProfileData(data)
                setNameDraft(data?.user?.username || '')
                setError(null)
            } catch (err) {
                if (!active) return
                if (currentIsAdmin && currentStoredUser?.username) {
                    setProfileData({
                        user: {
                            username: currentStoredUser.username,
                            email: currentStoredUser.email || '',
                            role: 'admin',
                            account: 'admin',
                            bio: 'DecryptMe platform administrator',
                            total_points: 0,
                            solved_count: 0,
                            rank: '-',
                            created_at: null,
                        },
                        skills: [],
                        activity: [],
                        achievements: [],
                    })
                    setNameDraft(currentStoredUser.username)
                    setError(null)
                } else {
                    setError(err.message)
                }
            } finally {
                if (active) setLoading(false)
            }
        }

        fetchProfile()
        return () => {
            active = false
        }
    }, [])

    async function uploadAvatar(file) {
        if (!file) return
        if (!file.type.startsWith('image/')) {
            setNotice('Choose a PNG, JPG, GIF, or WEBP image.')
            return
        }
        if (file.size > 5 * 1024 * 1024) {
            setNotice('Avatar must be 5 MB or smaller.')
            return
        }

        const token = getToken()
        if (!token) {
            setNotice('You must be signed in to upload a profile picture.')
            return
        }

        setAvatarBusy(true)
        setNotice('')
        try {
            const res = await fetch(`/api/users/me/avatar?name=${encodeURIComponent(file.name || 'avatar.jpg')}`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/octet-stream',
                },
                body: file,
            })
            const data = await readJson(res)
            if (!res.ok) throw new Error(data.error || 'Avatar upload failed.')
            setProfileData((current) => (current ? { ...current, user: { ...current.user, avatar_url: data.avatar_url } } : current))
            setNotice('Profile picture updated.')
        } catch (err) {
            setNotice(err.message || 'Avatar upload failed.')
        } finally {
            setAvatarBusy(false)
        }
    }

    async function saveUsername() {
        const username = String(nameDraft || '').trim()
        if (username.length < 3) {
            setNotice('Username must be at least 3 characters.')
            return
        }
        const token = getToken()
        if (!token) {
            setNotice('You must be signed in to edit your username.')
            return
        }

        setNameBusy(true)
        setNotice('')
        try {
            const data = await apiRequest('/api/users/me', {
                method: 'PATCH',
                body: { username },
                errorMessage: 'Could not update username.',
            })
            setProfileData((current) => (current ? { ...current, user: { ...current.user, username: data.user.username } } : current))
            setStoredUser({ username: data.user.username })
            setEditingName(false)
            setNotice('Username updated.')
        } catch (err) {
            setNotice(err.message || 'Could not update username.')
        } finally {
            setNameBusy(false)
        }
    }

    const user = {
        username: profileData?.user?.username || storedUser?.username || 'operator',
        email: profileData?.user?.email || storedUser?.email || '',
        role: profileData?.user?.role || storedUser?.role || 'user',
        account: profileData?.user?.account || storedUser?.account || 'user',
        bio: profileData?.user?.bio ?? (isAdminAccount ? 'DecryptMe platform administrator' : 'CTF Player'),
        avatar_url: profileData?.user?.avatar_url || null,
        avatar_border: profileData?.user?.avatar_border || null,
        completion_pct: profileData?.user?.completion_pct ?? 0,
        active_solved_count: profileData?.user?.active_solved_count ?? 0,
        total_challenges: profileData?.user?.total_challenges ?? 0,
        total_points: profileData?.user?.total_points ?? 0,
        solved_count: profileData?.user?.solved_count ?? 0,
        rank: profileData?.user?.rank ?? '-',
        created_at: profileData?.user?.created_at || null,
    }

    const rankLabel = Number.isFinite(Number(user.rank)) ? `#${user.rank}` : 'Unranked'

    const stats = [
        { label: 'Global rank', value: rankLabel, detail: 'Live standings', icon: RankIcon },
        { label: 'Total points', value: formatNumber(user.total_points), detail: 'Verified score', icon: SparkIcon },
        { label: 'Challenges solved', value: String(user.solved_count), detail: 'Database solved count', icon: CheckIcon },
        { label: 'Clearance', value: user.role === 'admin' ? 'Admin' : 'Operator', detail: 'Account tier', icon: FlameIcon },
    ]

    const activity = profileData?.activity || []
    const achievements = profileData?.achievements || []
    const scoreHistory = profileData?.score_progression || []

    const memberSince = user.created_at
        ? new Date(user.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        : 'Recently'

    const details = [
        { label: 'Handle', value: user.username },
        { label: 'Email', value: user.email || '-' },
        { label: 'Role', value: user.role || 'user' },
        { label: 'Member since', value: memberSince },
    ]

    return (
        <main className="relative z-10 mx-auto w-full max-w-[1360px] flex-1 px-5 pb-14 pt-7 sm:px-8 lg:pt-9">
            {loading && <ViewLoading className="h-64" message="Loading profile from database…" />}

            {error && <ViewError message={`Failed to load profile: ${error}`} />}

            {!loading && !error && (
                <>
                    <ProfileHeader
                        user={user}
                        memberSince={memberSince}
                        avatarBusy={avatarBusy}
                        editingName={editingName}
                        nameDraft={nameDraft}
                        nameBusy={nameBusy}
                        onPickAvatar={() => avatarInputRef.current?.click()}
                        onAvatarChange={(e) => {
                            const file = e.target.files?.[0]
                            e.target.value = ''
                            if (file) uploadAvatar(file)
                        }}
                        onEditName={() => {
                            setNameDraft(user.username)
                            setEditingName(true)
                            setNotice('')
                        }}
                        onCancelName={() => {
                            setEditingName(false)
                            setNameDraft(user.username)
                        }}
                        onNameDraft={setNameDraft}
                        onSaveName={saveUsername}
                        avatarInputRef={avatarInputRef}
                    />

                    {notice ? (
                        <div className="mt-3 rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-[12px] text-white/80">
                            {notice}
                        </div>
                    ) : null}

                    <section aria-label="Operator stats" className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
                        {stats.map((stat) => (
                            <StatCard key={stat.label} stat={stat} />
                        ))}
                    </section>

                    <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
                        <div className="flex min-w-0 flex-col gap-4">
                            <ScoreProgressionGraph
                                createdAt={user.created_at}
                                totalPoints={user.total_points}
                                history={scoreHistory}
                            />
                            <RecentActivity activity={activity} />
                        </div>
                        <div className="flex min-w-0 flex-col gap-4">
                            <OperatorDetails details={details} />
                        </div>
                    </div>

                    <div className="mt-4">
                        <Achievements achievements={achievements} />
                    </div>
                </>
            )}
        </main>
    )
}

function ProfileHeader({
    user,
    memberSince,
    avatarBusy,
    editingName,
    nameDraft,
    nameBusy,
    onPickAvatar,
    onAvatarChange,
    onEditName,
    onCancelName,
    onNameDraft,
    onSaveName,
    avatarInputRef,
}) {
    const userInitials = initials(user.username || 'OP')
    const hasBorder = Boolean(user.avatar_border)
    const rankLabel = Number.isFinite(Number(user.rank)) ? `#${user.rank}` : 'Unranked'

    return (
        <section className="relative rounded-2xl border border-neon/20 bg-[#080f0b] p-5 sm:p-6">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_120%_at_100%_0%,rgba(115,247,109,0.13),transparent_60%)]" />
                <div className="bg-grid absolute inset-y-0 right-0 w-56 opacity-20 [mask-image:linear-gradient(to_left,#000,transparent)]" />
                <span className="absolute -right-1 -top-12 select-none font-mono text-[130px] leading-none text-neon/[0.045]">{userInitials}</span>
            </div>

            <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
                <div className="relative shrink-0">
                    {hasBorder ? (
                        <RankAvatar
                            border={user.avatar_border}
                            src={user.avatar_url}
                            alt={`${user.username} profile picture`}
                            initials={userInitials}
                            size="lg"
                            ambient
                        />
                    ) : user.avatar_url ? (
                        <img
                            src={user.avatar_url}
                            alt={`${user.username} profile picture`}
                            className="size-20 rounded-2xl border border-neon/25 object-cover shadow-[inset_0_0_24px_rgba(115,247,109,0.1)]"
                        />
                    ) : (
                        <span aria-hidden="true" className="grid size-20 place-items-center rounded-2xl border border-neon/25 bg-[#0d1a11] font-mono text-2xl font-semibold text-neon shadow-[inset_0_0_24px_rgba(115,247,109,0.1)]">
                            {userInitials}
                        </span>
                    )}
                    <button
                        type="button"
                        onClick={onPickAvatar}
                        disabled={avatarBusy}
                        className="absolute -bottom-1 -right-1 z-20 grid size-7 place-items-center rounded-full border border-neon/30 bg-[#0d1a11] text-neon transition hover:bg-neon/10 disabled:opacity-60"
                        title="Change profile picture"
                        aria-label="Change profile picture"
                    >
                        {avatarBusy ? <span className="size-3 animate-spin rounded-full border border-neon/30 border-t-neon" /> : <CameraIcon className="size-3.5" />}
                    </button>
                    <input
                        ref={avatarInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/gif,image/webp"
                        className="hidden"
                        onChange={onAvatarChange}
                    />
                </div>

                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                        {editingName ? (
                            <div className="flex flex-wrap items-center gap-2">
                                <input
                                    value={nameDraft}
                                    onChange={(e) => onNameDraft(e.target.value.slice(0, 32))}
                                    maxLength={32}
                                    className="h-9 w-52 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-[15px] font-semibold text-white outline-none focus:border-neon/40"
                                    aria-label="Username"
                                />
                                <button type="button" onClick={onSaveName} disabled={nameBusy} className="h-9 rounded-lg bg-neon px-3 text-[12px] font-semibold text-[#04120a] disabled:opacity-60">
                                    {nameBusy ? 'Saving…' : 'Save'}
                                </button>
                                <button type="button" onClick={onCancelName} disabled={nameBusy} className="h-9 rounded-lg border border-white/10 px-3 text-[12px] text-white/75 hover:bg-white/[0.04]">
                                    Cancel
                                </button>
                            </div>
                        ) : (
                            <>
                                <h1 className="text-[24px] font-semibold tracking-[-0.025em] text-white sm:text-[28px]">{user.username}</h1>
                                <button
                                    type="button"
                                    onClick={onEditName}
                                    className="rounded-lg border border-white/10 px-2.5 py-1 text-[11px] font-medium text-white/70 transition hover:border-neon/25 hover:text-neon"
                                >
                                    Edit username
                                </button>
                            </>
                        )}
                        <span className="rounded-full border border-neon/25 bg-neon/[0.08] px-2 py-0.5 font-mono text-[8px] uppercase tracking-[0.14em] text-neon">
                            {user.role === 'admin' ? 'Administrator' : 'Verified operator'}
                        </span>
                    </div>
                    <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
                        Rank {rankLabel} · {formatNumber(user.total_points)} pts · Joined {memberSince}
                    </p>
                    <div className="mt-2 max-w-xl">
                        <p className="text-[12px] leading-relaxed text-muted sm:text-[13px]">
                            {user.bio || 'No bio yet.'}
                        </p>
                    </div>
                </div>
            </div>
        </section>
    )
}

function StatCard({ stat }) {
    const Icon = stat.icon
    return (
        <div className="relative overflow-hidden rounded-xl border border-white/[0.07] bg-[#080d0a]/80 p-3.5 backdrop-blur-sm sm:p-4">
            <div className="flex items-center justify-between gap-2">
                <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-muted">{stat.label}</p>
                <Icon className="size-4 shrink-0 text-neon/55" />
            </div>
            <p className="mt-2.5 text-[22px] font-semibold leading-none tracking-tight text-white sm:text-[24px]">{stat.value}</p>
            <p className="mt-1.5 text-[10px] text-muted">{stat.detail}</p>
        </div>
    )
}

function ScoreProgressionGraph({ createdAt, totalPoints, history }) {
    const [range, setRange] = useState('all')
    const [categoryFilter, setCategoryFilter] = useState('all')
    const [hover, setHover] = useState(null)
    const [nowMs] = useState(() => Date.now())

    const normalizedHistory = useMemo(() => {
        return (history || [])
            .map((h) => ({
                at: new Date(h.solved_at),
                points: Number(h.points_awarded || 0),
                category: String(h.category || ''),
            }))
            .filter((h) => !Number.isNaN(h.at.getTime()))
            .filter((h) => {
                if (categoryFilter === 'cryptography') return /crypto/i.test(h.category)
                if (categoryFilter === 'forensics') return /forensic/i.test(h.category)
                return true
            })
            .sort((a, b) => a.at - b.at)
    }, [history, categoryFilter])

    const createdDate = useMemo(() => {
        const d = createdAt ? new Date(createdAt) : null
        if (d && !Number.isNaN(d.getTime())) return d
        return normalizedHistory[0]?.at || new Date(nowMs)
    }, [createdAt, normalizedHistory, nowMs])

    const { series, earnedInPeriod, highestScore, currentScore, startLabel } = useMemo(() => {
        const now = new Date(nowMs)
        const rangeDays = range === '7' ? 7 : range === '30' ? 30 : range === '90' ? 90 : null
        const windowStart = rangeDays ? new Date(now.getTime() - rangeDays * 24 * 60 * 60 * 1000) : new Date(createdDate)
        const displayStart = rangeDays
            ? (windowStart > createdDate ? windowStart : new Date(createdDate))
            : new Date(createdDate)

        let baseline = 0
        let earned = 0
        const pointsInWindow = []

        for (const item of normalizedHistory) {
            if (item.at < displayStart) {
                baseline += item.points
            } else if (item.at <= now) {
                earned += item.points
                pointsInWindow.push({ at: item.at, points: item.points })
            } else {
                pointsInWindow.push({ at: item.at, points: item.points })
            }
        }

        const filteredCurrent = baseline + earned
        // For "all challenges", prefer the authoritative totalPoints; for category filters use the filtered cumulative.
        const actualCurrent = categoryFilter === 'all'
            ? (Number.isFinite(Number(totalPoints)) ? Number(totalPoints) : filteredCurrent)
            : filteredCurrent
        const pts = []
        let running = baseline
        pts.push({ at: new Date(displayStart), cumulative: running, points: 0, label: 'Start' })
        for (const p of pointsInWindow) {
            running += p.points
            pts.push({ at: p.at, cumulative: running, points: p.points })
        }

        const last = pts[pts.length - 1]
        if (!last || last.at.getTime() < now.getTime()) {
            pts.push({ at: now, cumulative: actualCurrent, points: 0, label: 'Now' })
        } else if (last && last.cumulative !== actualCurrent) {
            pts.push({ at: now, cumulative: actualCurrent, points: 0, label: 'Now' })
        }

        const safePts = pts.map((p) => ({ ...p, cumulative: Math.max(0, Number(p.cumulative || 0)) }))
        const highest = safePts.reduce((m, p) => Math.max(m, p.cumulative), 0)

        return {
            series: safePts,
            earnedInPeriod: earned,
            highestScore: Math.max(highest, actualCurrent),
            currentScore: actualCurrent,
            startLabel: displayStart,
        }
    }, [range, normalizedHistory, createdDate, totalPoints, categoryFilter, nowMs])

    const w = 760
    const h = 280
    const pad = { top: 18, right: 20, bottom: 34, left: 48 }
    const iw = w - pad.left - pad.right
    const ih = h - pad.top - pad.bottom

    const minX = series[0]?.at.getTime() || 0
    const maxX = series[series.length - 1]?.at.getTime() || 1
    const xSpan = Math.max(maxX - minX, 1)
    const yMaxRaw = Math.max(10, ...series.map((p) => p.cumulative), currentScore)
    const yMax = Math.ceil(yMaxRaw / 10) * 10 || 10

    const xFor = (date) => pad.left + ((date.getTime() - minX) / xSpan) * iw
    const yFor = (val) => pad.top + ih - (Math.max(0, val) / yMax) * ih

    const linePath = series.map((p, i) => `${i === 0 ? 'M' : 'L'} ${xFor(p.at).toFixed(2)} ${yFor(p.cumulative).toFixed(2)}`).join(' ')
    const areaPath = series.length
        ? `${linePath} L ${xFor(series[series.length - 1].at).toFixed(2)} ${(pad.top + ih).toFixed(2)} L ${xFor(series[0].at).toFixed(2)} ${(pad.top + ih).toFixed(2)} Z`
        : ''

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(yMax * t))
    const xTickCount = range === '7' ? 4 : 5
    const xTicks = Array.from({ length: xTickCount }, (_, i) => new Date(minX + (xSpan * i) / (xTickCount - 1 || 1)))

    const formatDate = (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
    const formatDateTime = (d) => d.toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' })

    const ranges = [
        { key: '7', label: '7 Days' },
        { key: '30', label: '30 Days' },
        { key: '90', label: '90 Days' },
        { key: 'all', label: 'All Time' },
    ]

    const categoryFilters = [
        { key: 'all', label: 'All Challenges' },
        { key: 'cryptography', label: 'Cryptography Only' },
        { key: 'forensics', label: 'Forensics Only' },
    ]

    return (
        <section className="rounded-2xl border border-white/[0.07] bg-[#080d0a]/80 p-4 backdrop-blur-sm sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-neon/70">Score progression</p>
                    <h2 className="mt-1 text-[15px] font-semibold text-white">Cumulative score over time</h2>
                    <p className="mt-1 text-[11px] text-muted">Total points earned since account creation ({formatDate(new Date(createdDate))}).</p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                    {ranges.map((r) => (
                        <button
                            key={r.key}
                            type="button"
                            onClick={() => { setRange(r.key); setHover(null) }}
                            className={`rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em] transition ${range === r.key ? 'border-neon/35 bg-neon/[0.08] text-neon' : 'border-white/[0.08] bg-white/[0.02] text-muted hover:text-white/80'}`}
                        >
                            {r.label}
                        </button>
                    ))}
                </div>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
                {categoryFilters.map((f) => (
                    <button
                        key={f.key}
                        type="button"
                        onClick={() => { setCategoryFilter(f.key); setHover(null) }}
                        className={`rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.1em] transition ${categoryFilter === f.key ? 'border-sky-400/35 bg-sky-400/[0.08] text-sky-300' : 'border-white/[0.08] bg-white/[0.02] text-muted hover:text-white/80'}`}
                    >
                        {f.label}
                    </button>
                ))}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-white/[0.07] bg-black/20 px-3 py-3">
                    <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-muted">{categoryFilter === 'all' ? 'Current score' : 'Category score'}</p>
                    <p className="mt-1.5 text-[20px] font-semibold leading-none text-white">{formatNumber(currentScore)} <span className="text-[10px] font-normal text-muted">pts</span></p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-black/20 px-3 py-3">
                    <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-muted">Earned in period</p>
                    <p className="mt-1.5 text-[20px] font-semibold leading-none text-neon">{formatNumber(earnedInPeriod)} <span className="text-[10px] font-normal text-muted">pts</span></p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-black/20 px-3 py-3">
                    <p className="font-mono text-[8px] uppercase tracking-[0.14em] text-muted">Highest score</p>
                    <p className="mt-1.5 text-[20px] font-semibold leading-none text-white">{formatNumber(highestScore)} <span className="text-[10px] font-normal text-muted">pts</span></p>
                </div>
            </div>

            <div className="relative mt-4 rounded-xl border border-white/[0.06] bg-black/20 p-2 sm:p-3">
                <svg viewBox={`0 0 ${w} ${h}`} className="h-[220px] w-full sm:h-[280px]" role="img" aria-label="Cumulative score line graph">
                    <defs>
                        <linearGradient id="scoreLineFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#73f76d" stopOpacity="0.28" />
                            <stop offset="100%" stopColor="#73f76d" stopOpacity="0" />
                        </linearGradient>
                        <linearGradient id="scoreLineStroke" x1="0" y1="0" x2="1" y2="0">
                            <stop offset="0%" stopColor="#73f76d" stopOpacity="0.7" />
                            <stop offset="100%" stopColor="#b7ffb2" stopOpacity="1" />
                        </linearGradient>
                        <filter id="scoreGlow">
                            <feGaussianBlur stdDeviation="2.5" result="blur" />
                            <feMerge>
                                <feMergeNode in="blur" />
                                <feMergeNode in="SourceGraphic" />
                            </feMerge>
                        </filter>
                    </defs>

                    {yTicks.map((tick) => {
                        const y = yFor(tick)
                        return (
                            <g key={tick}>
                                <line x1={pad.left} y1={y} x2={w - pad.right} y2={y} stroke="rgba(255,255,255,0.07)" strokeDasharray="4 4" />
                                <text x={pad.left - 8} y={y + 3} textAnchor="end" fontSize="9" fill="rgba(255,255,255,0.45)" fontFamily="ui-monospace, monospace">{tick}</text>
                            </g>
                        )
                    })}

                    {xTicks.map((tick, i) => {
                        const x = xFor(tick)
                        return (
                            <g key={i}>
                                <line x1={x} y1={pad.top} x2={x} y2={pad.top + ih} stroke="rgba(255,255,255,0.03)" />
                                <text x={x} y={h - 8} textAnchor="middle" fontSize="9" fill="rgba(255,255,255,0.45)" fontFamily="ui-monospace, monospace">{formatDate(tick)}</text>
                            </g>
                        )
                    })}

                    {areaPath ? <path d={areaPath} fill="url(#scoreLineFill)" /> : null}
                    {linePath ? <path d={linePath} fill="none" stroke="url(#scoreLineStroke)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" filter="url(#scoreGlow)" /> : null}

                    {series.map((p, i) => {
                        const x = xFor(p.at)
                        const y = yFor(p.cumulative)
                        const isHover = hover === i
                        const isEarn = p.points > 0
                        return (
                            <g key={`${p.at.getTime()}-${i}`}>
                                {(isEarn || isHover) && (
                                    <circle cx={x} cy={y} r={isHover ? 5 : 3.5} fill={isHover ? '#d7ffd3' : '#73f76d'} stroke="#081008" strokeWidth="1.5" />
                                )}
                                <circle
                                    cx={x} cy={y} r="10" fill="transparent"
                                    onMouseEnter={() => setHover(i)}
                                    onMouseLeave={() => setHover(null)}
                                />
                            </g>
                        )
                    })}
                </svg>

                {hover !== null && series[hover] && (() => {
                    const p = series[hover]
                    const left = ((xFor(p.at) - pad.left) / iw) * 100
                    const top = (yFor(p.cumulative) / h) * 100
                    return (
                        <div
                            className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg border border-neon/20 bg-[#09110c]/95 px-3 py-2 shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
                            style={{ left: `calc(${left}% * 0.86 + 7%)`, top: `max(8px, calc(${top}% - 52px))` }}
                        >
                            <p className="font-mono text-[8px] uppercase tracking-[0.1em] text-muted">{formatDateTime(p.at)}</p>
                            <p className="mt-1 font-mono text-[11px] font-semibold text-neon">{formatNumber(p.cumulative)} pts</p>
                            {p.points > 0 ? <p className="mt-0.5 font-mono text-[8px] text-white/60">+{formatNumber(p.points)} pts earned</p> : null}
                        </div>
                    )
                })()}
            </div>

            <p className="mt-3 text-[10px] text-muted">
                Showing cumulative points from {formatDateTime(startLabel)} to now. Points earned before the selected range are included in the starting value.
            </p>
        </section>
    )
}
function RecentActivity({ activity }) {
    return (
        <section className="rounded-2xl border border-white/[0.07] bg-[#080d0a]/80 p-4 backdrop-blur-sm sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-[14px] font-semibold text-white">Recent activity</h2>
                    <p className="mt-1 text-[11px] text-muted">Your verified captures from database.</p>
                </div>
                <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-muted">
                    {activity.length} {activity.length === 1 ? 'capture' : 'captures'}
                </span>
            </div>
            {activity.length === 0 ? (
                <p className="mt-4 font-mono text-[11px] text-muted">No solves recorded yet.</p>
            ) : (
                <ul className="mt-3 divide-y divide-white/[0.05]">
                    {activity.map((item) => (
                        <li key={item.solve_id} className="flex items-center gap-3 py-3">
                            <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.025] font-mono text-[8px] text-muted">
                                {item.category.slice(0, 3).toUpperCase()}
                            </span>
                            <div className="min-w-0 flex-1">
                                <p className="truncate text-[12px] font-medium text-white/85">{item.name}</p>
                                <p className="mt-0.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted">
                                    {item.category} · {new Date(item.solved_at).toLocaleDateString()}
                                </p>
                            </div>
                            <span className="shrink-0 font-mono text-[10px] text-neon/85">+{item.points}</span>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    )
}

function OperatorDetails({ details }) {
    return (
        <section className="rounded-2xl border border-white/[0.07] bg-[#080d0a]/80 p-4 backdrop-blur-sm sm:p-5">
            <h2 className="text-[14px] font-semibold text-white">Operator details</h2>
            <p className="mt-1 text-[11px] text-muted">Database profile information.</p>
            <dl className="mt-3">
                {details.map((detail) => (
                    <div key={detail.label} className="flex items-center justify-between gap-4 border-b border-white/[0.04] py-2.5 last:border-b-0 last:pb-0">
                        <dt className="font-mono text-[8px] uppercase tracking-[0.12em] text-muted">{detail.label}</dt>
                        <dd className="text-right text-[11px] text-white/75">{detail.value}</dd>
                    </div>
                ))}
            </dl>
        </section>
    )
}

const BADGE_PARTICLES = {
    ember: [
        { left: '16%', top: '76%', delay: '0s', duration: '1.8s', size: 3 },
        { left: '74%', top: '68%', delay: '0.4s', duration: '2.1s', size: 2 },
        { left: '48%', top: '82%', delay: '0.9s', duration: '1.6s', size: 3 },
        { left: '28%', top: '22%', delay: '1.2s', duration: '2.4s', size: 2 },
        { left: '84%', top: '30%', delay: '1.6s', duration: '2s', size: 2 },
    ],
    violet: [
        { left: '14%', top: '70%', delay: '0s', duration: '2.8s', size: 3 },
        { left: '80%', top: '24%', delay: '0.5s', duration: '3.1s', size: 2 },
        { left: '68%', top: '76%', delay: '1s', duration: '2.5s', size: 3 },
        { left: '24%', top: '20%', delay: '1.4s', duration: '3.3s', size: 2 },
        { left: '50%', top: '14%', delay: '1.8s', duration: '2.7s', size: 2 },
    ],
    electric: [
        { left: '12%', top: '34%', delay: '0s', duration: '1.1s', size: 3 },
        { left: '84%', top: '58%', delay: '0.25s', duration: '1.3s', size: 2 },
        { left: '72%', top: '20%', delay: '0.6s', duration: '1s', size: 3 },
        { left: '22%', top: '74%', delay: '0.9s', duration: '1.2s', size: 2 },
        { left: '52%', top: '82%', delay: '1.2s', duration: '1.1s', size: 2 },
    ],
    gold: [
        { left: '12%', top: '72%', delay: '0s', duration: '2.8s', size: 3 },
        { left: '82%', top: '22%', delay: '0.5s', duration: '3.2s', size: 2 },
        { left: '72%', top: '78%', delay: '1s', duration: '2.6s', size: 3 },
        { left: '24%', top: '18%', delay: '1.4s', duration: '3.4s', size: 2 },
        { left: '88%', top: '58%', delay: '1.9s', duration: '3s', size: 2 },
    ],
    signal: [
        { left: '18%', top: '70%', delay: '0s', duration: '2.2s', size: 3 },
        { left: '78%', top: '26%', delay: '0.4s', duration: '2.8s', size: 2 },
        { left: '64%', top: '78%', delay: '0.9s', duration: '2.1s', size: 3 },
        { left: '30%', top: '18%', delay: '1.3s', duration: '2.6s', size: 2 },
        { left: '86%', top: '62%', delay: '1.7s', duration: '2.4s', size: 2 },
    ],
    holy: [
        { left: '14%', top: '72%', delay: '0s', duration: '2.6s', size: 3 },
        { left: '82%', top: '24%', delay: '0.45s', duration: '3s', size: 2 },
        { left: '70%', top: '76%', delay: '0.9s', duration: '2.4s', size: 3 },
        { left: '26%', top: '20%', delay: '1.3s', duration: '3.2s', size: 2 },
        { left: '50%', top: '12%', delay: '1.7s', duration: '2.8s', size: 2 },
        { left: '88%', top: '54%', delay: '2.1s', duration: '2.5s', size: 2 },
    ],
    crimson: [
        { left: '18%', top: '74%', delay: '0s', duration: '2.4s', size: 3 },
        { left: '78%', top: '28%', delay: '0.6s', duration: '2.9s', size: 2 },
        { left: '66%', top: '72%', delay: '1.1s', duration: '2.2s', size: 3 },
        { left: '28%', top: '24%', delay: '1.5s', duration: '3s', size: 2 },
        { left: '84%', top: '56%', delay: '1.9s', duration: '2.5s', size: 2 },
    ],
    cosmic: [
        { left: '14%', top: '68%', delay: '0s', duration: '3s', size: 3 },
        { left: '82%', top: '22%', delay: '0.5s', duration: '3.4s', size: 2 },
        { left: '70%', top: '78%', delay: '1s', duration: '2.8s', size: 3 },
        { left: '24%', top: '18%', delay: '1.4s', duration: '3.6s', size: 2 },
        { left: '52%', top: '10%', delay: '1.8s', duration: '2.9s', size: 2 },
        { left: '88%', top: '58%', delay: '2.2s', duration: '3.1s', size: 2 },
    ],
}

function BadgeEffect({ effect, color, glow, soft }) {
    const particles = BADGE_PARTICLES[effect] || BADGE_PARTICLES.gold
    return (
        <div
            aria-hidden="true"
            className={`badge-fx badge-fx-${effect}`}
            style={{ '--badge-color': color, '--badge-glow': glow, '--badge-soft': soft }}
        >
            <span className="badge-fx-aura" />
            <span className="badge-fx-sheen" />
            {effect === 'electric' ? (
                <>
                    <span className="badge-fx-bolt badge-fx-bolt-a" />
                    <span className="badge-fx-bolt badge-fx-bolt-b" />
                </>
            ) : null}
            {effect === 'crimson' ? <span className="badge-fx-smoke" /> : null}
            {effect === 'holy' ? <span className="badge-fx-halo" /> : null}
            {effect === 'cosmic' ? <span className="badge-fx-orbit" /> : null}
            {particles.map((p, i) => (
                <span
                    key={i}
                    className="badge-fx-particle"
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
        </div>
    )
}

function BadgeCard({ badge }) {
    const isLocked = !badge.unlocked
    const meta = badgeMeta(badge.code) || {}
    const effect = meta.effect || 'gold'
    const image = meta.image || `/badges/${String(badge.code || '').toLowerCase()}.webp`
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

    return (
        <article
            className={`group relative overflow-hidden rounded-xl border p-3 transition duration-300 ${isLocked ? 'border-white/[0.06] bg-white/[0.015]' : 'bg-[#0a120d]'}`}
            style={!isLocked ? {
                borderColor: `color-mix(in srgb, ${color} 38%, transparent)`,
                boxShadow: `0 0 0 1px color-mix(in srgb, ${color} 10%, transparent), 0 10px 28px -10px ${glow}`,
                backgroundImage: `linear-gradient(180deg, color-mix(in srgb, ${color} 12%, transparent), rgba(0,0,0,0))`,
                '--badge-color': color,
                '--badge-glow': glow,
                '--badge-soft': soft,
            } : undefined}
        >
            {!isLocked ? <BadgeEffect effect={effect} color={color} glow={glow} soft={soft} /> : null}

            <div className="relative flex items-start justify-between gap-2">
                <span
                    className="rounded-md border px-1.5 py-0.5 font-mono text-[7px] font-semibold uppercase tracking-[0.08em]"
                    style={!isLocked ? {
                        borderColor: `color-mix(in srgb, ${color} 35%, transparent)`,
                        color,
                        backgroundColor: soft,
                    } : { borderColor: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.35)', backgroundColor: 'rgba(255,255,255,0.02)' }}
                >
                    {badge.code}
                </span>
                <span
                    className="font-mono text-[7px] uppercase tracking-[0.12em]"
                    style={!isLocked ? { color: `color-mix(in srgb, ${color} 85%, white)` } : { color: 'rgba(255,255,255,0.35)' }}
                >
                    {isLocked ? 'Locked' : 'Earned'}
                </span>
            </div>

            <div className="relative mt-3 flex justify-center">
                <div
                    className={`relative grid size-20 place-items-center rounded-2xl sm:size-24 ${isLocked ? '' : 'badge-icon-float'}`}
                    style={!isLocked ? {
                        filter: `drop-shadow(0 0 10px ${glow}) drop-shadow(0 0 24px ${soft})`,
                    } : undefined}
                >
                    {!isLocked ? <span className="badge-icon-backdrop" style={{ background: `radial-gradient(circle, ${soft} 0%, transparent 72%)` }} /> : null}
                    <img
                        src={image}
                        alt={`${badge.name} badge`}
                        loading="lazy"
                        draggable={false}
                        className={`relative z-[1] h-full w-full object-contain transition duration-300 ${isLocked ? 'opacity-30 grayscale saturate-0 contrast-75' : 'opacity-100 group-hover:scale-[1.04]'}`}
                    />
                </div>
            </div>

            <h3 className="relative mt-3 text-center text-[11px] font-semibold tracking-[-0.01em]" style={!isLocked ? { color: `color-mix(in srgb, ${color} 22%, white)` } : { color: 'rgba(255,255,255,0.45)' }}>
                {badge.name}
            </h3>
            <p className={`relative mt-1 text-center text-[9px] leading-relaxed ${isLocked ? 'text-muted' : 'text-white/55'}`}>
                {badge.description}
            </p>
        </article>
    )
}

function Achievements({ achievements }) {
    const unlockedCount = achievements.filter((a) => a.unlocked).length
    return (
        <section className="relative overflow-hidden rounded-2xl border border-neon/15 bg-[#080d0a]/80 p-4 backdrop-blur-sm sm:p-5">
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-[radial-gradient(ellipse_60%_100%_at_50%_0%,rgba(115,247,109,0.10),transparent_70%)]" />
            <div className="relative flex items-center justify-between gap-3">
                <div>
                    <p className="font-mono text-[9px] uppercase tracking-[0.16em] text-neon/70">Badge collection</p>
                    <h2 className="mt-1 text-[15px] font-semibold text-white">Achievement badges</h2>
                    <p className="mt-1 text-[11px] text-muted">Earn challenges to unlock every badge. Your unlocked badges are shown on the leaderboard.</p>
                </div>
                <span className="rounded-full border border-neon/20 bg-neon/[0.06] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-neon/85">
                    {unlockedCount} / {achievements.length}
                </span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {achievements.map((badge) => (
                    <BadgeCard key={badge.id} badge={badge} />
                ))}
            </div>
        </section>
    )
}

function CameraIcon({ className }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h1.3l1-1.5h6.4l1 1.5h1.3A2.5 2.5 0 0 1 20 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5v-9Z" />
            <circle cx="12" cy="12" r="3.25" />
        </svg>
    )
}
function RankIcon({ className }) {
    return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 15a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z" /><path d="m8.5 14-1.5 7 5-3 5 3-1.5-7" /></svg>)
}
function SparkIcon({ className }) {
    return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" /><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z" /></svg>)
}
function CheckIcon({ className }) {
    return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>)
}
function FlameIcon({ className }) {
    return (<svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 22c4 0 7-2.7 7-6.5 0-2.8-1.7-5.1-3.6-6.8-.3 1.6-1.2 2.8-2.4 3.2.2-3-1.5-5.5-4-6.9.2 3.1-1.1 5.2-2.5 7.2A8.7 8.7 0 0 0 5 15.5C5 19.3 8 22 12 22Z" /></svg>)
}

export default Profile
