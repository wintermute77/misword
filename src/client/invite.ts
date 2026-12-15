// Copy link and Share link (ticket 05, Scenarios 17–21).

export type InviteOutcome = 'copied' | 'copy-failed' | 'shared' | 'cancelled'

// Reports success only once the clipboard write has succeeded (Scenario 17).
export async function copyLink(url: string): Promise<InviteOutcome> {
  try {
    if (!navigator.clipboard) return 'copy-failed'
    await navigator.clipboard.writeText(url)
    return 'copied'
  } catch {
    return 'copy-failed'
  }
}

// Opens the device's share options, or copies the link where there are none (Scenario 20).
// Cancelling the share sheet is not an error (Scenario 21).
export async function shareLink(url: string): Promise<InviteOutcome> {
  if (typeof navigator.share !== 'function') return copyLink(url)
  try {
    await navigator.share({ title: 'Misword', text: 'Join my Misword session', url })
    return 'shared'
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
    return copyLink(url)
  }
}
