import { cloudflareTest } from '@cloudflare/vitest-plugin'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Three projects, one per layer (ADR 7):
// - game: pure rules and shared protocol, plain Node, no Cloudflare runtime.
// - worker: the Worker and Durable Objects, running in workerd.
// - client: React components and hooks, in jsdom.
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'game',
          environment: 'node',
          include: ['src/game/**/*.test.ts', 'src/shared/**/*.test.ts'],
        },
      },
      {
        plugins: [cloudflareTest({ wrangler: { configPath: './wrangler.jsonc' } })],
        test: {
          name: 'worker',
          include: ['src/worker/**/*.test.ts'],
        },
      },
      {
        plugins: [react()],
        test: {
          name: 'client',
          environment: 'jsdom',
          include: ['src/client/**/*.test.{ts,tsx}'],
          setupFiles: ['src/client/test-setup.ts'],
        },
      },
    ],
  },
})
