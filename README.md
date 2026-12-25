# pcklbl

Offline single-player pickleball prototype built with TypeScript, Phaser, Vite, and Go WebAssembly (WASM). Completed ranked results persist locally in IndexedDB when available.

## Play

Open `dist/index.html` directly in a browser after building. No network connection or local server is required.

Choose a player or select **New player** and enter a display name. Choose Singles or Doubles, then select Play ranked or Practice. Press Esc and choose Main menu to leave a match paused.

### Family profiles

Each player has separate singles and doubles ratings, wins, losses and best rallies. A previous single-player save appears as **Dev Testing**. Switching players asks before discarding a paused match.

Profiles are passwordless. Anyone using the same browser profile can select a player or reset that player's ratings. IndexedDB keeps saves local to the browser and site address. A different device, browser, hostname or port has separate saves, even when the game is served from the same homelab. Clearing site data removes the saves.

### Controls

Auto Hit and Run start enabled. Auto Footwork starts disabled, so you control movement with WASD. On touch screens it starts enabled.

Auto Hit waits until the ball is level with you or in front, and Auto Footwork drops back behind the bounce of a lob. The ring around your player shows paddle reach and turns yellow when a swing would connect.

- `W` `A` `S` `D` — Move manually. Press `F` to toggle auto footwork. Hold `Shift` to run or check Run for continuous sprinting.
- Arrow keys or mouse — Aim for one shot. Up goes deeper, down goes closer to the net. Auto aim returns after contact. Press `R` to cancel your aim early.
- Click, tap, or `Space` — Serve, swing, or advance to the next rally.
- `H` — Toggle Auto hit. Serves and rallies advance automatically. You can still aim, select a shot, and swing manually. Auto footwork is independent.
- `5` — Drop arcs into the kitchen and brings you forward with auto footwork. Aim left or right to place it.
- `1` / `2` / `3` / `4` / `5` — Select Drive, Dink, Lob, Smash, or Drop.
- Select Smash before a lob drops. Swing with `Space` or tap the court when the overhead cue appears. Low balls and serves use a drive. Aim deep to clear the net.
- `Esc` — Pause

### Advanced shots

- **Crosscourt dink** — Move wide near the kitchen, select Dink and aim diagonally into the opposite half of the kitchen.
- **Third-shot drop** — Let the return bounce, then use Drop to land the third shot inside the kitchen.
- **Around the post (ATP)** — Select Drive and move outside the sideline before a wide dink bounces. With Auto Hit on and aim reset (R), the player waits for a reachable angle and drives deep down the same line. The ball can pass below net height if its path clears the outside of the post.
- **Erne** — Move outside the sideline beside the kitchen and volley a drive back over the net. Keep clear of the kitchen during the follow-through.

## Build and Development

### Prerequisites

- Go 1.27.5+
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
