// Build-time settings read through import.meta.env.
interface ImportMetaEnv {
  // The Google Tag Manager container ID, e.g. GTM-ABC1234. Set only in production builds (plan 19).
  readonly VITE_GTM_ID?: string
}
