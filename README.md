# pcklbl

Offline single-player pickleball prototype built with TypeScript, Phaser, Vite, and Go WebAssembly (WASM). Completed ranked results persist locally in IndexedDB when available.

## Play

Open `dist/index.html` directly in a browser after building. No network connection or local server is required.

Open **Career** to play singles or doubles matches in ranked or practice mode.

### Controls

Auto Hit and Run start enabled. Auto Footwork starts disabled, so you control movement with WASD.

- `W` `A` `S` `D` — Move manually. Press `F` to toggle auto footwork. Hold `Shift` to run or check Run for continuous sprinting.
- Arrow keys or mouse — Aim. Up goes deeper, down goes closer to the net. Press `R` to restore automatic targeting.
- Click, tap, or `Space` — Serve, swing, or advance to the next rally.
- `H` — Toggle Auto hit. Serves and rallies advance automatically. You can still aim, select a shot, and swing manually. Auto footwork is independent.
- `5` — Drop arcs into the kitchen and brings you forward with auto footwork. Aim left or right to place it.
- `1` / `2` / `3` / `4` / `5` — Select Drive, Dink, Lob, Smash, or Drop.
- Select Smash before a lob drops. Swing with `Space` or tap the court when the overhead cue appears. Low balls and serves use a drive. Aim deep to clear the net.
- `Esc` — Pause

### Advanced shots

- **Crosscourt dink** — Move wide near the kitchen, select Dink and aim diagonally into the opposite half of the kitchen.
- **Third-shot drop** — Let the return bounce, then use Drop to land the third shot inside the kitchen.
- **Around the post (ATP)** — Chase a wide bounce outside the sideline and drive deep down the same line. The ball can pass below net height if its path clears the outside of the post.
- **Erne** — Move outside the sideline beside the kitchen and volley a drive back over the net. Keep clear of the kitchen during the follow-through.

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

Start the local development server at http://localhost:5188/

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
