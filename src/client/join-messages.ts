// Agreed wording (plan/02-join-session.md).
export const JOIN_MESSAGES = {
  required: 'Enter your four-digit session code.',
  'too-short': 'The session code must be 4 digits.',
  'too-long': 'Session codes are only 4 digits. We kept the first 4.',
  'not-digits': 'The session code must be 4 digits.',
  'not-found': 'No active session uses that code. Check it and try again.',
  ended: 'That session has ended.',
  full: 'That session is full.',
  network: "Couldn't connect. Check your connection and try again.",
} as const

export const messageFor = (error: string) =>
  JOIN_MESSAGES[error as keyof typeof JOIN_MESSAGES] ?? JOIN_MESSAGES.network
