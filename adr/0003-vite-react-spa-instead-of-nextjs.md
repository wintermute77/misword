# 3. Build the frontend as a Vite + React SPA instead of Next.js

Date: 2026-12-15

## Status

Accepted

## Context

The client is a mobile-first single-page app with two routes: the landing page and `/s/:id`. All of its state comes from the server over a WebSocket. It has no content to render on the server and no SEO needs.

We first leaned towards Next.js. We rejected these options:

- **Next.js through vinext.** This is Cloudflare's default path for Next.js on Workers. vinext reimplements the Next.js API on Vite and does not have full parity. We would add a compatibility layer to get server rendering and React Server Components, which this app doesn't use.
- **Next.js through OpenNext.** This is closer to real Next.js, but heavier, and Cloudflare no longer recommends it for new projects.

## Decision

We build the frontend as a React + TypeScript SPA with Vite. The same Worker serves it as static assets, alongside the API and the Durable Objects (ADR 4). Development uses the Cloudflare Vite plugin, which runs the Worker and its Durable Objects locally in workerd.

## Consequences

- There is one project, one build and one deploy. Local development matches production closely.
- Static asset requests are free on Workers and don't count towards the request limits.
- We need a small client-side router, or simple path matching, for the two routes.
- If we ever want server rendering, we would need a new ADR. Nothing currently suggests we will.
