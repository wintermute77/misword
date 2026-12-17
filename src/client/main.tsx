import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/fraunces/600.css'
import '@fontsource/fraunces/700.css'
import '@fontsource/plus-jakarta-sans/500.css'
import '@fontsource/plus-jakarta-sans/600.css'
import '@fontsource/plus-jakarta-sans/700.css'
import '@fontsource/jetbrains-mono/600.css'
import '../../design/misword.css'
import './styles.css'
import { loadAnalytics } from './analytics.ts'
import { App } from './App.tsx'

const root = document.getElementById('root')
if (!root) throw new Error('Missing #root element')

// Loads GTM only if this device already accepted analytics (plan 19).
loadAnalytics()

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
