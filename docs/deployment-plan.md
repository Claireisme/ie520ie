# Deployment Plan

Current recommendation: deploy the first public beta to Vercel.

## Why Vercel First

- The project is a standard Next.js App Router application with Route Handlers.
- The current build/start flow already works with `npm run build` and
  `npm run start`.
- Vercel has first-class Next.js deployment and environment-variable handling.
- Preview deployments are useful before sending the public URL to users.

Official references:

- Vercel environments and preview/production deployments:
  https://vercel.com/docs/deployments/environments
- Vercel environment variables:
  https://vercel.com/docs/environment-variables

## Why Cloudflare Later

Cloudflare is still a good candidate for a later phase, especially if the app
moves toward Workers, D1/KV/R2, Turnstile, or edge-first API hosting. For this
Next.js app, Cloudflare Workers deployment requires the OpenNext adapter layer
and additional configuration.

Official references:

- Cloudflare Workers Next.js guide:
  https://developers.cloudflare.com/workers/framework-guides/web-apps/nextjs/
- OpenNext Cloudflare CLI:
  https://opennext.js.org/cloudflare/cli

## Required Production Environment Variables

```text
ADMIN_TOKEN=<long-random-secret>
NEXT_PUBLIC_MAP_TILE_URL=<production-approved tile URL>
NEXT_PUBLIC_MAP_ATTRIBUTION=<tile attribution text>
```

Optional, only if online geocoding is enabled:

```text
GEOCODING_PROVIDER=nominatim
NOMINATIM_USER_AGENT=<project/version contact>
```

## Vercel Settings

- Framework preset: Next.js
- Build command: `npm run build`
- Development command: `npm run dev`
- Production output: managed by Vercel
- Production branch: choose the branch used for public releases
- Environment variables: set separately for Preview and Production

## Public-Beta Warning

The deployed site should be described as a public beta / prototype. Current
scores, candidate crime-rate signals, and GDA prototype layers remain
`production_ready: false` and must not be presented as official safety advice.
