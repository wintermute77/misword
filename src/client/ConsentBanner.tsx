import { useState } from 'react'
import { analyticsConfigured, getConsent, setConsent, type Consent } from './analytics.ts'

export const CONSENT_TEXT =
  'Can we use Google Analytics cookies to see how Misword gets played? We never record names, clues or votes.'

// Asks once per device, on the landing and join screens (plan 19). `open` forces it to show
// again, for the landing screen's Privacy link.
export function ConsentBanner({ open, onClose }: { open?: boolean; onClose?: () => void }) {
  const [answered, setAnswered] = useState(false)
  if (!analyticsConfigured()) return null
  if (!open && (answered || getConsent() !== null)) return null

  const choose = (choice: Consent) => {
    setConsent(choice)
    setAnswered(true)
    onClose?.()
  }

  return (
    <section className="consent" aria-label="Cookies">
      <p className="type-body">{CONSENT_TEXT}</p>
      <div className="consent-actions">
        <button className="btn-secondary" onClick={() => choose('denied')}>
          No thanks
        </button>
        <button className="btn-primary" onClick={() => choose('granted')}>
          Allow
        </button>
      </div>
    </section>
  )
}
