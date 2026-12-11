import { JetBrains_Mono, Space_Grotesk } from 'next/font/google'
import './globals.css'
import NavigationBridge from '@/src/components/NavigationBridge.jsx'

const spaceGrotesk = Space_Grotesk({
    subsets: ['latin'],
    weight: ['400', '500', '600', '700'],
    display: 'swap',
    variable: '--font-space-grotesk',
})

const jetbrainsMono = JetBrains_Mono({
    subsets: ['latin'],
    weight: ['400', '500', '600'],
    display: 'swap',
    variable: '--font-jetbrains-mono',
})

export const metadata = {
    title: 'decryptme — CTF platform',
    description: 'DecryptMe is a CTF arena for hackers, builders, and problem-solvers.',
    icons: {
        icon: [
            { url: '/decryptme-logo.svg', type: 'image/svg+xml', sizes: 'any' },
            { url: '/favicon-32.png', type: 'image/png', sizes: '32x32' },
            { url: '/favicon-16.png', type: 'image/png', sizes: '16x16' },
        ],
        shortcut: '/favicon.ico',
    },
}

export const viewport = {
    themeColor: '#050806',
    width: 'device-width',
    initialScale: 1,
}

export default function RootLayout({ children }) {
    return (
        <html lang="en" className={`${spaceGrotesk.variable} ${jetbrainsMono.variable}`}>
            <body>
                {children}
                <NavigationBridge />
            </body>
        </html>
    )
}
