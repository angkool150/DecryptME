// Client-side event helpers for synchronizing reward unlock popups and
// profile/border refreshes across pages without tight component coupling.

export const REWARDS_ENQUEUE_EVENT = 'decryptme:rewards-enqueue'
export const REWARDS_CHECK_EVENT = 'decryptme:rewards-check'
export const PROFILE_UPDATED_EVENT = 'decryptme:profile-updated'

export function notifyPendingRewards(rewards = []) {
    if (typeof window === 'undefined') return
    if (Array.isArray(rewards) && rewards.length > 0) {
        window.dispatchEvent(new CustomEvent(REWARDS_ENQUEUE_EVENT, { detail: rewards }))
    } else {
        window.dispatchEvent(new CustomEvent(REWARDS_CHECK_EVENT))
    }
}

export function triggerRewardsCheck() {
    if (typeof window === 'undefined') return
    window.dispatchEvent(new CustomEvent(REWARDS_CHECK_EVENT))
}

export function notifyProfileUpdated() {
    if (typeof window === 'undefined') return
    window.dispatchEvent(new CustomEvent(PROFILE_UPDATED_EVENT))
}
