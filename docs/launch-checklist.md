# MVP Launch Checklist

Stage 14 of `develop.md` prepares the public MVP. Current launch state:
prototype/public-beta only, not an official production safety score.

## Environment

- Set `ADMIN_TOKEN` to a non-default value.
- Confirm production refuses admin access if `ADMIN_TOKEN` is missing.
- Set `NEXT_PUBLIC_MAP_TILE_URL` to a tile provider that permits the expected usage.
- Set `NEXT_PUBLIC_MAP_ATTRIBUTION` according to the tile provider terms.
- Keep `API_SECRET`, future geocoding keys, and admin credentials out of source control.
- Keep `GEOCODING_PROVIDER` empty unless a compliant provider and rate limits are configured.
- If `GEOCODING_PROVIDER=nominatim`, set a real `NOMINATIM_USER_AGENT` contact string.

## Current Data Publication Status

- Runtime areas: 37 total.
- Dublin core: 25 areas.
- GDA map-published prototype areas: 12.
- GDA score-prep-ready areas: 11.
- GDA blocked context areas shown on the map: 1.
- `Dundrum / Sandyford` broad composite fallback is retained in processed audit
  data, but not map-published because Dublin 14, Dublin 16, and Dublin 18 are
  preferred as separate visible areas.
- All scores and candidate crime-rate signals remain `production_ready: false`.

## Required Pages

- `/privacy`
- `/disclaimer`
- `/data-sources`
- `/ie-admin`

## Pre-Launch Commands

```bash
npm install
npm run validate
npm run build
```

If running outside the full validation pipeline, run at least:

```bash
npm run baseline:generate
npm run scores:recalculate
npm run coverage:gda:publish
npm run coverage:gda:blockers
npm run seed:verify
npm run typecheck
npm run build
```

## Recommended First Hosting Target

Use Vercel for the first public beta.

- Framework preset: Next.js.
- Build command: `npm run build`.
- Do not use `npm run dev` in production.
- Set environment variables separately for Preview and Production.
- Keep the first deployment as public beta / prototype, not an official safety
  product.

Cloudflare can be revisited later if the project moves toward Workers,
Turnstile, D1/KV/R2, or edge-first APIs.

## Manual Checks

Automated smoke test:

```bash
npm run smoke -- https://your-production-domain.example
```

For local verification:

```bash
npm run smoke -- http://localhost:3000
```

Manual checks:

- Open `/` on desktop and mobile viewport.
- Switch `EN / 中文` and confirm UI text changes while place names stay English.
- Search for `Temple Bar`, `Dublin 2`, `Dundrum`, `Sandyford`, and `Swords`.
- Confirm `Dundrum` lands on `Dublin 14` and `Sandyford` lands on `Dublin 18`.
- Confirm Dublin 14, Dublin 16, and Dublin 18 render as separate areas.
- Submit feedback and confirm it enters `pending`.
- Visit `/ie-admin` and approve/reject test feedback with the production admin token.
- Confirm `/api/v1/map-layer` returns a `layer_version`.
- Confirm `/api/v1/app/config` returns `production_ready: false`.
- Confirm `/api/v1/admin/feedback` rejects requests without the production
  admin token.
- Confirm `/privacy`, `/disclaimer`, and `/data-sources` are reachable.

## Not Ready For Launch Until

- Real production hosting is configured with HTTPS.
- Tile provider terms are confirmed.
- `ADMIN_TOKEN` is rotated away from the development default.
- The privacy and disclaimer text receive legal/privacy review.
- Admin token, API secrets, and any geocoding provider credentials are set in
  hosting environment variables, not committed files.
- `/ie-admin` is not linked from the public UI, is marked `noindex,nofollow`,
  and is disallowed in `robots.txt`.
- Feedback rate limiting is understood as MVP in-memory protection. For broader
  public traffic, add Turnstile or persistent server-side rate limiting before
  marketing the site widely.
