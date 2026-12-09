'use client'

import { useCallback, useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { apiRequest } from '../lib/api.js'
import { formatDateTime } from './admin/helpers.js'
import {
    Badge,
    EmptyState,
    ErrorBanner,
    Field,
    NoticeBanner,
    Panel,
    PrimaryButton,
    Select,
    Spinner,
    inputClass,
    textareaClass,
} from './admin/ui.jsx'

const CATEGORIES = [
    { value: 'bug', label: 'Bug or broken feature' },
    { value: 'content', label: 'Challenge content' },
    { value: 'account', label: 'Account or login' },
    { value: 'performance', label: 'Performance' },
    { value: 'other', label: 'Something else' },
]

const STATUS_TONES = {
    open: 'amber',
    in_progress: 'blue',
    resolved: 'neon',
    closed: 'muted',
}

const EMPTY_FORM = {
    category: 'bug',
    subject: '',
    description: '',
    page_url: '',
}

function ReportProblem() {
    const pathname = usePathname()
    const [form, setForm] = useState(EMPTY_FORM)
    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [reports, setReports] = useState([])
    const [loadingReports, setLoadingReports] = useState(true)

    const queryMyReports = useCallback(
        () =>
            apiRequest('/api/reports/mine', {
                errorMessage: 'Failed to load your reports.',
                includeServerError: false,
            }),
        [],
    )

    const loadReports = useCallback(async () => {
        setLoadingReports(true)
        try {
            const data = await queryMyReports()
            setReports(data.reports || [])
        } catch {
            // Keep the form usable even if the recent-report list cannot load.
            setReports([])
        } finally {
            setLoadingReports(false)
        }
    }, [queryMyReports])

    useEffect(() => {
        let active = true

        async function init() {
            try {
                const data = await queryMyReports()
                if (active) setReports(data.reports || [])
            } catch {
                if (active) setReports([])
            } finally {
                if (active) setLoadingReports(false)
            }
        }

        init()
        return () => {
            active = false
        }
    }, [queryMyReports])

    async function submit(event) {
        event.preventDefault()
        if (submitting) return
        setSubmitting(true)
        setError('')
        setNotice('')

        try {
            await apiRequest('/api/reports', {
                method: 'POST',
                body: { ...form, page_url: form.page_url || pathname || '/' },
            })
            setForm(EMPTY_FORM)
            setNotice('Report submitted. The team will review it shortly.')
            await loadReports()
        } catch (err) {
            setError(err.message)
        } finally {
            setSubmitting(false)
        }
    }

    const openCount = reports.filter((report) => report.status === 'open' || report.status === 'in_progress').length

    return (
        <main className="relative z-10 mx-auto w-full max-w-[1200px] flex-1 px-5 pb-14 pt-7 sm:px-8 lg:pt-9">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-neon/75">
                        Operator feedback
                    </p>
                    <h1 className="mt-2 text-[24px] font-semibold tracking-[-0.025em] text-white sm:text-[28px]">
                        Report a problem
                    </h1>
                    <p className="mt-1.5 max-w-xl text-[12px] text-muted sm:text-[13px]">
                        Found something broken? Send the details to the admin team. Reports are tied to your account.
                    </p>
                </div>
                <div className="flex items-center gap-2.5 rounded-full border border-white/[0.07] bg-white/[0.02] px-3 py-1.5">
                    <span aria-hidden="true" className="animate-pulse-dot size-1.5 rounded-full bg-neon" />
                    <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-white/70">
                        {openCount} open
                    </span>
                </div>
            </div>

            {notice ? (
                <div className="mt-4">
                    <NoticeBanner message={notice} onDismiss={() => setNotice('')} />
                </div>
            ) : null}

            <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
                <Panel
                    title="Send a report"
                    description="The more detail you provide, the faster we can track it down."
                >
                    <form onSubmit={submit} className="space-y-4 p-4 sm:p-5">
                        <ErrorBanner message={error} />

                        <div className="grid gap-4 sm:grid-cols-2">
                            <Field label="Category" hint="required">
                                <Select
                                    value={form.category}
                                    onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
                                >
                                    {CATEGORIES.map((category) => (
                                        <option key={category.value} value={category.value}>
                                            {category.label}
                                        </option>
                                    ))}
                                </Select>
                            </Field>
                            <Field label="Page" hint="auto-filled">
                                <input
                                    value={form.page_url || pathname || '/'}
                                    onChange={(event) => setForm((current) => ({ ...current, page_url: event.target.value }))}
                                    maxLength={2048}
                                    className={inputClass}
                                    placeholder="/challenges"
                                />
                            </Field>
                        </div>

                        <Field label="Subject" hint="required">
                            <input
                                value={form.subject}
                                onChange={(event) => setForm((current) => ({ ...current, subject: event.target.value }))}
                                maxLength={160}
                                required
                                className={inputClass}
                                placeholder="Short summary of the problem"
                            />
                        </Field>

                        <Field label="Description" hint="max 5000">
                            <textarea
                                value={form.description}
                                onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                                rows={8}
                                maxLength={5000}
                                required
                                className={textareaClass}
                                placeholder="What happened? What did you expect to happen? Include steps to reproduce if possible."
                            />
                        </Field>

                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
                            <p className="font-mono text-[9px] text-muted">
                                {form.description.length} / 5000 characters
                            </p>
                            <PrimaryButton type="submit" disabled={submitting}>
                                {submitting ? 'Submitting…' : 'Submit report'}
                            </PrimaryButton>
                        </div>
                    </form>
                </Panel>

                <Panel
                    title="Your recent reports"
                    description={`${reports.length} report${reports.length === 1 ? '' : 's'} on record.`}
                >
                    {loadingReports ? (
                        <Spinner label="Loading reports…" />
                    ) : reports.length === 0 ? (
                        <EmptyState
                            title="No reports yet"
                            description="Submitted reports and their status will appear here."
                        />
                    ) : (
                        <div className="divide-y divide-white/[0.05]">
                            {reports.map((report) => (
                                <article key={report.id} className="px-4 py-3.5 sm:px-5">
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                        <h3 className="min-w-0 flex-1 truncate text-[12.5px] font-medium text-white/90">
                                            {report.subject}
                                        </h3>
                                        <Badge tone={STATUS_TONES[report.status] || 'muted'}>
                                            {String(report.status || '').replace('_', ' ')}
                                        </Badge>
                                    </div>
                                    <p className="mt-1 font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted">
                                        #{report.id} · {report.category} · {formatDateTime(report.created_at)}
                                    </p>
                                    {report.admin_note ? (
                                        <p className="mt-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[11px] leading-relaxed text-white/65">
                                            {report.admin_note}
                                        </p>
                                    ) : null}
                                </article>
                            ))}
                        </div>
                    )}
                </Panel>
            </div>
        </main>
    )
}

export default ReportProblem
