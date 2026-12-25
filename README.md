# pcklbl

Offline single-player pickleball prototype built with TypeScript, Phaser, Vite, and Go WebAssembly (WASM). Completed ranked results persist locally in IndexedDB when available.

## Play

Open `dist/index.html` directly in a browser after building. No network connection or local server is required.

Open **Career** to play singles or doubles matches in ranked or practice mode.

### Controls

- `W` `A` `S` `D` — Move (optional auto-footwork available)
- Mouse — Aim
- Click, tap, or `Space` — Swing
- `1` / `2` / `3` — Select drive, soft, or lob shot
- `Esc` — Pause

## Build and Development

### Prerequisites

- Go 1.24+
- Node.js 26

### Commands

Install dependencies and build the standalone offline bundle

```sh
npm ci
npm run build
```

`npm run build` outputs a standalone `dist/index.html` that opens directly offline.

Start the local development server

```sh
npm run dev
```

Run tests

```sh
npm test
```

## Notes and Limitations

- Offline single-player prototype only.
- Local ratings are independent of DUPR.
- Official pickleball rules are incomplete.
