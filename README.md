# cfsm-theme-purcarte-plus

A frosted-glass third-party theme for **[CF-Server-Monitor](https://github.com/huilang-me/CF-Server-Monitor/)**, ported from [YoungYannick/komari-theme-purcarte-plus](https://github.com/YoungYannick/komari-theme-purcarte-plus) (based on [Montia37/komari-theme-purcarte](https://github.com/Montia37/komari-theme-purcarte), MIT License).

## Features

- Preserves the PurCarte-Plus UI (Grid / Compact / Table layouts, StatsBar, interactive 3D Earth Globe, Finance Widget, Announcement & Protection helpers, custom appearance & theme editor)
- Strict CF-Server-Monitor API & D1 quota compliance:
  - Uses only public CFSM endpoints (`/api/config`, `/api/servers`, `/api/server`, `/api/history/all`, `/api/ws`, `POST /api/theme_options`)
  - Single `/api/config` & `/api/servers` fetch on load with WebSocket `batchUpdate` throttled UI updates (max 1 render/s, `tabular-nums` layout stability)
  - Detail page (`/#/server/:id`) uses `subscribe=<id>` WS + unified `/api/history/all` (`0.167 / 0.5 / 1 / 6 / 12 / 24 / 48 / 96 / 168` hours), shared across CPU/Memory/Swap/Disk/Disk IO/GPU/Network/Connections/Processes and 3-state (`false` / `null` Timeout / `0`) Ping charts
  - Supports public/private site modes, Turnstile caching (`X-Turnstile-Verified`), `visibilitychange` WS lifecycle handling, `frontend_ws_timeout_minutes` prompts, and server-persisted `theme_options`
  - Built-in automated GitHub Actions build publishing `index.html` and `assets/` to the `dist` branch (append-only commits)

## Installation on CF-Server-Monitor

1. Wait for GitHub Actions to publish `index.html` and `assets/` on the `dist` branch.
2. In your CF-Server-Monitor Admin UI (`/admin#/admin`) -> Appearance / Theme settings, select custom GitHub theme repository `Robotwizardt/cfsm-theme-purcarte-plus` (branch `dist`).

## Development & Build

```bash
npm ci
npm run dev     # proxies /api, /flags, /os-icons to VITE_API_TARGET (default https://cfsm.821891.xyz)
npm run build   # outputs standalone dist/index.html + dist/assets/
npm run lint
```

Optional build environment variables / GitHub Actions Secrets:
- `API_BASE`: inject `<meta name="apiBase" ...>`
- `TITLE`: override `<title>`
- `BACKGROUND_IMAGE`: inject body background image CSS
- `CSP_API`, `CSP_STATIC`: inject extra CSP meta tags
