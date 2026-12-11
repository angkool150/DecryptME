'use client'

import { useCallback, useEffect, useState } from 'react'
import { apiRequest } from '../../lib/api.js'
import { cx, formatDateTime } from './helpers.js'
import {
    Badge,
    ConfirmDialog,
    DangerButton,
    EmptyState,
    ErrorBanner,
    Field,
    MiniStat,
    Modal,
    NoticeBanner,
    Panel,
    PrimaryButton,
    RowButton,
    SecondaryButton,
    Select,
    Spinner,
    textareaClass,
} from './ui.jsx'

const STATUS_TONES = {
    open: 'amber',
    in_progress: 'blue',
    resolved: 'neon',
    closed: 'muted',
}

const PRIORITY_TONES = {
    low: 'muted',
    normal: 'blue',
    high: 'red',
}

const EMPTY_FORM = { status: 'open', priority: 'normal', admin_note: '' }

function ReportsSection({ onDataChanged }) {
    const [reports, setReports] = useState([])
    const [counts, setCounts] = useState({ open: 0, in_progress: 0, resolved: 0 })
    const [statusFilter, setStatusFilter] = useState('')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [notice, setNotice] = useState('')
    const [busyId, setBusyId] = useState(null)

    const [modalOpen, setModalOpen] = useState(false)
    const [editing, setEditing] = useState(null)
    const [form, setForm] = useState(EMPTY_FORM)
    const [saving, setSaving] = useState(false)
    const [modalError, setModalError] = useState('')
    const [pendingDelete, setPendingDelete] = useState(null)

    const fetchReportsData = useCallback(async () => {
        const query = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : ''
        return apiRequest(`/api/admin/reports${query}`)
    }, [statusFilter])

    const applyReportsData = useCallback((data) => {
        setReports(data.reports || [])
        if (data.counts) {
            setCounts({
                open: Number(data.counts.open || 0),
                in_progress: Number(data.counts.in_progress || 0),
                resolved: Number(data.counts.resolved || 0),
            })
        }
        setError('')
    }, [])

    const refresh = useCallback(async () => {
        setLoading(true)
        try {
            const data = await fetchReportsData()
            applyReportsData(data)
        } catch (err) {
            setError(err.message)
        } finally {
            setLoading(false)
        }
    }, [fetchReportsData, applyReportsData])

    useEffect(() => {
        let active = true

        async function load() {
            setLoading(true)
            try {
                const data = await fetchReportsData()
                if (active) applyReportsData(data)
            } catch (err) {
                if (active) setError(err.message)
            } finally {
                if (active) setLoading(false)
            }
        }

        load()
        return () => {
            active = false
        }
    }, [fetchReportsData, applyReportsData])

    function openEdit(report) {
        setEditing(report)
        setForm({
            status: report.status || 'open',
            priority: report.priority || 'normal',
            admin_note: report.admin_note || '',
        })
        setModalError('')
        setModalOpen(true)
    }

    async function save(event) {
        event.preventDefault()
        if (saving || !editing) return
        setSaving(true)
        setModalError('')

        try {
            await apiRequest(`/api/admin/reports/${editing.id}`, { method: 'PATCH', body: form })
            setNotice(`Report #${editing.id} updated.`)
            setModalOpen(false)
            await refresh()
            onDataChanged?.()
        } catch (err) {
            setModalError(err.message)
        } finally {
            setSaving(false)
        }
    }

    async function confirmRemove() {
        const report = pendingDelete
        if (!report) return
        setBusyId(report.id)
        try {
            await apiRequest(`/api/admin/reports/${report.id}`, { method: 'DELETE' })
            setNotice(`Report #${report.id} deleted.`)
            setPendingDelete(null)
            await refresh()
            onDataChanged?.()
        } catch (err) {
            setError(err.message)
        } finally {
            setBusyId(null)
        }
    }

    return (
        <div className="space-y-4">
            {error ? <ErrorBanner message={error} /> : null}
            <NoticeBanner message={notice} onDismiss={() => setNotice('')} />

            <div className="grid gap-2.5 sm:grid-cols-3">
                <MiniStat label="Open" value={counts.open} tone="text-amber-300" />
                <MiniStat label="In progress" value={counts.in_progress} tone="text-sky-300" />
                <MiniStat label="Resolved" value={counts.resolved} tone="text-neon" />
            </div>

            <Panel
                title="Problem reports"
                description="Feedback submitted by operators. Update status, set priority, and leave a note for the reporter."
                actions={
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative">
                            <Select
                                size="sm"
                                value={statusFilter}
                                onChange={(event) => setStatusFilter(event.target.value)}
                            >
                                <option value="">All statuses</option>
                                <option value="open">Open</option>
                                <option value="in_progress">In progress</option>
                                <option value="resolved">Resolved</option>
                                <option value="closed">Closed</option>
                            </Select>
                        </div>
                        <RowButton onClick={refresh} disabled={loading}>Refresh</RowButton>
                    </div>
                }
            >
                {loading ? (
                    <Spinner label="Loading reports…" />
                ) : reports.length === 0 ? (
                    <EmptyState
                        title="No reports"
                        description="Problem reports submitted by operators will appear here."
                    />
                ) : (
                    <div className="divide-y divide-white/[0.05]">
                        {reports.map((report) => (
                            <article key={report.id} className="px-4 py-4 sm:px-5">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0 flex-1">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="text-[13px] font-semibold text-white/90">{report.subject}</h3>
                                            <Badge tone={STATUS_TONES[report.status] || 'muted'}>
                                                {String(report.status || '').replace('_', ' ')}
                                            </Badge>
                                            <Badge tone={PRIORITY_TONES[report.priority] || 'muted'}>
                                                {report.priority || 'normal'} priority
                                            </Badge>
                                        </div>
                                        <p className="mt-0.5 font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted">
                                            #{report.id} · {report.reporter || 'deleted user'} · {report.category} · {formatDateTime(report.created_at)}
                                            {report.page_url ? ` · ${report.page_url}` : ''}
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap justify-end gap-1.5">
                                        <RowButton onClick={() => openEdit(report)}>Triage</RowButton>
                                        <DangerButton
                                            onClick={() => setPendingDelete(report)}
                                            disabled={busyId === report.id}
                                            className="h-auto rounded-md px-2 py-1 text-[9.5px]"
                                        >
                                            Delete
                                        </DangerButton>
                                    </div>
                                </div>
                                <p className="mt-2.5 max-w-4xl whitespace-pre-line text-[11.5px] leading-relaxed text-white/65">
                                    {report.description}
                                </p>
                                {report.admin_note ? (
                                    <p className={cx(
                                        'mt-2.5 rounded-lg border px-3 py-2 text-[11px] leading-relaxed',
                                        'border-neon/15 bg-neon/[0.035] text-neon/80'
                                    )}>
                                        {report.admin_note}
                                    </p>
                                ) : null}
                                {report.resolved_at ? (
                                    <p className="mt-2 font-mono text-[8.5px] uppercase tracking-[0.1em] text-muted">
                                        Resolved by {report.resolver || 'admin'} · {formatDateTime(report.resolved_at)}
                                    </p>
                                ) : null}
                            </article>
                        ))}
                    </div>
                )}
            </Panel>

            <Modal
                open={modalOpen}
                onClose={() => setModalOpen(false)}
                title="Triage report"
                description={editing ? `Report #${editing.id} · ${editing.subject}` : ''}
                width="max-w-2xl"
            >
                <form onSubmit={save} className="space-y-3.5">
                    {modalError ? <ErrorBanner message={modalError} /> : null}

                    <div className="grid gap-3.5 sm:grid-cols-2">
                        <Field label="Status">
                            <Select
                                value={form.status}
                                onChange={(event) => setForm((current) => ({ ...current, status: event.target.value }))}
                            >
                                <option value="open">Open</option>
                                <option value="in_progress">In progress</option>
                                <option value="resolved">Resolved</option>
                                <option value="closed">Closed</option>
                            </Select>
                        </Field>
                        <Field label="Priority">
                            <Select
                                value={form.priority}
                                onChange={(event) => setForm((current) => ({ ...current, priority: event.target.value }))}
                            >
                                <option value="low">Low</option>
                                <option value="normal">Normal</option>
                                <option value="high">High</option>
                            </Select>
                        </Field>
                    </div>

                    <Field label="Admin note" hint="visible to reporter">
                        <textarea
                            value={form.admin_note}
                            onChange={(event) => setForm((current) => ({ ...current, admin_note: event.target.value }))}
                            rows={6}
                            maxLength={5000}
                            className={textareaClass}
                            placeholder="Add investigation notes, actions taken, or a response for the reporter."
                        />
                    </Field>

                    <div className="flex justify-end gap-2 border-t border-white/[0.06] pt-4">
                        <SecondaryButton type="button" onClick={() => setModalOpen(false)}>Cancel</SecondaryButton>
                        <PrimaryButton type="submit" disabled={saving}>
                            {saving ? 'Saving…' : 'Save report'}
                        </PrimaryButton>
                    </div>
                </form>
            </Modal>

            <ConfirmDialog
                open={Boolean(pendingDelete)}
                onClose={() => {
                    if (busyId !== pendingDelete?.id) setPendingDelete(null)
                }}
                onConfirm={confirmRemove}
                title="Delete report?"
                message="This will permanently remove the report and its admin notes."
                detail={pendingDelete ? `#${pendingDelete.id} — ${pendingDelete.subject || 'Untitled report'}` : ''}
                confirmLabel="Delete report"
                busy={Boolean(pendingDelete && busyId === pendingDelete.id)}
                tone="danger"
            />
        </div>
    )
}

export default ReportsSection
