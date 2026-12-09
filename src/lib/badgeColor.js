const colorCache = new Map()
const inflight = new Map()

function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
}

function mixWithWhite(hex, amount = 0.28) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
    if (!m) return hex
    const r = parseInt(m[1], 16)
    const g = parseInt(m[2], 16)
    const b = parseInt(m[3], 16)
    return rgbToHex(r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount)
}

function rgba(hex, alpha) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
    if (!m) return `rgba(250,204,21,${alpha})`
    return `rgba(${parseInt(m[1], 16)}, ${parseInt(m[2], 16)}, ${parseInt(m[3], 16)}, ${alpha})`
}

function pickFromImage(img) {
    const canvas = document.createElement('canvas')
    const size = 24
    canvas.width = size
    canvas.height = size
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return null
    ctx.clearRect(0, 0, size, size)
    ctx.drawImage(img, 0, 0, size, size)
    const { data } = ctx.getImageData(0, 0, size, size)

    let best = null
    let sumR = 0, sumG = 0, sumB = 0, count = 0

    for (let i = 0; i < data.length; i += 4) {
        const a = data[i + 3]
        if (a < 120) continue
        const r = data[i]
        const g = data[i + 1]
        const b = data[i + 2]
        const max = Math.max(r, g, b)
        const min = Math.min(r, g, b)
        const sat = max === 0 ? 0 : (max - min) / max
        const lum = (r * 0.2126 + g * 0.7152 + b * 0.0722) / 255
        // ignore near-black/near-white background pixels
        if (lum < 0.08 || lum > 0.96) continue
        sumR += r; sumG += g; sumB += b; count += 1
        const score = sat * 0.75 + (1 - Math.abs(lum - 0.55)) * 0.25
        if (!best || score > best.score) best = { r, g, b, score }
    }

    if (!best) return null
    // blend dominant pick with average to avoid one noisy pixel
    const avgR = count ? sumR / count : best.r
    const avgG = count ? sumG / count : best.g
    const avgB = count ? sumB / count : best.b
    const r = best.r * 0.65 + avgR * 0.35
    const g = best.g * 0.65 + avgG * 0.35
    const b = best.b * 0.65 + avgB * 0.35
    const color = rgbToHex(r, g, b)
    return {
        color,
        glow: rgba(color, 0.5),
        soft: rgba(color, 0.16),
        tint: mixWithWhite(color, 0.25),
    }
}

export function getCachedBadgeColor(src) {
    return colorCache.get(src) || null
}

export function loadBadgeColor(src) {
    if (!src || typeof window === 'undefined') return Promise.resolve(null)
    if (colorCache.has(src)) return Promise.resolve(colorCache.get(src))
    if (inflight.has(src)) return inflight.get(src)

    const p = new Promise((resolve) => {
        const img = new Image()
        img.decoding = 'async'
        img.crossOrigin = 'anonymous'
        img.onload = () => {
            const value = pickFromImage(img)
            if (value) colorCache.set(src, value)
            inflight.delete(src)
            resolve(value)
        }
        img.onerror = () => {
            inflight.delete(src)
            resolve(null)
        }
        img.src = src
    })
    inflight.set(src, p)
    return p
}
