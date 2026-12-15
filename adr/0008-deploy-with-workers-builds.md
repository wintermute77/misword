# 8. Deploy with Workers Builds

Date: 2026-12-15

## Status

Accepted

## Context

The code lives in `wintermute77/misword` on GitHub, and we deploy to the personal Cloudflare account (ADR 2). We want every push to deploy without manual steps. We also want to keep secrets out of GitHub.

We rejected these options:

- **GitHub Actions with `wrangler deploy`.** This needs a Cloudflare API token stored as a GitHub secret. Pushing workflow files would also need the `workflow` scope, which the local `wintermute77` token doesn't have.
- **Manual deploys from a laptop.** These are easy to forget, and the live version drifts from `main`.

## Decision

We deploy with Workers Builds, Cloudflare's GitHub integration, connected to `wintermute77/misword`. A push to `main` builds and deploys to production. A push to any other branch builds a preview version with its own URL.

## Consequences

- No Cloudflare credentials are stored in GitHub, and no workflow files are needed.
- Builds run on Cloudflare's included build minutes for the Free plan, which are plenty for this project.
- The personal Cloudflare account must be connected to the GitHub repository once, through the Cloudflare dashboard.
- Each deploy to `main` drops the live WebSocket connections (ADR 4), so a push mid-game interrupts players until they reconnect.

## Notes

Added 2026-12-15, after the first deploy:

- The Cloudflare Workers and Pages GitHub App must have `wintermute77/misword` in its repository access. Without it, the first build runs, but pushes never trigger builds.
- Branch builds run `npx wrangler preview`. The Worker needs a `previews.durable_objects` block in `wrangler.jsonc`, or the preview fails with error 1101.
- `"preview_urls": true` gives each branch preview a `workers.dev` URL. Because it is a Worker-level setting, it only takes effect after a production deploy.
- Production is at `https://misword.bncsy.workers.dev/`.
