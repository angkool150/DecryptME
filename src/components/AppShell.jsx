'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import AppLayout from './AppLayout.jsx'
import { getToken } from '../lib/api.js'

function activeItemFor(pathname) {
    if (pathname === '/' || pathname === '') return 'Dashboard'
    if (pathname.startsWith('/challenges')) return 'Challenges'
    if (pathname.startsWith('/leaderboard')) return 'Leaderboard'
    if (pathname.startsWith('/profile')) return 'Profile'
    if (pathname.startsWith('/admin')) return 'Admin'
    return 'Dashboard'
}

const subscribeNoop = () => () => {}
const getClientHasToken = () => Boolean(getToken())
const getServerHasToken = () => false

// Client-side auth gate: the Supabase Auth JWT lives in localStorage and is
// sent as an Authorization Bearer header by the API client.
export default function AppShell({ children }) {
    const pathname = usePathname() || '/'
    const router = useRouter()
    const hasToken = useSyncExternalStore(subscribeNoop, getClientHasToken, getServerHasToken)

    useEffect(() => {
        if (!getToken()) {
            router.replace('/login')
        }
    }, [router, pathname, hasToken])

    if (!hasToken) {
        return <div className="min-h-svh bg-void" aria-busy="true" />
    }

    return <AppLayout activeItem={activeItemFor(pathname)}>{children}</AppLayout>
}
