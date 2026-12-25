# pcklbl

Single-player pickleball for a trusted home network. Phaser and Go WebAssembly run every rally in the browser. The Go server serves the game and saves family profiles to SQLite. There are no accounts or passwords. Anyone who can reach the server can play as any profile and reset rankings.

## Play

With the existing Go 1.27.5+, Node.js 26 and npm dependencies installed, run from the checkout root.

```sh
npm run build
npm start
```

Open http://localhost:8080 or use the host's LAN address from another device. Select or create a player, then choose ranked singles, ranked doubles, practice or Story Mode. Esc opens the pause menu. A paused match stays in the current tab until you reload, change players or start another match.

### Road to Pro

Win seven matches from Maple Park to the tour championship. Pick Mika for drives or Tess for dinks before chapter three. That partner stays with you for the remaining doubles matches. Each win earns 100 coins. Meeting the chapter's rally target in a win adds 50. Spend coins on movement, smashes, automatic footwork or a jersey. Purchases apply when a new story match starts. Losing lets you retry the chapter.

The server saves story results, recruitment and purchases independently of ranked statistics. Practice never saves a result. Reset rankings preserves wins, losses, best rallies and the campaign.

### Container

Build on a machine with the same CPU architecture as the Docker host. The build uses the local Go and frontend toolchains. Docker copies the Linux binary, bundled HTML and an Alpine Node runtime into the image.

```sh
npm run container
docker compose up -d --build
```

The default runtime source is `node:26-alpine`. To reuse an existing compatible Alpine image offline, set `NODE_IMAGE` to its local tag before running Compose. It must contain `/usr/local/bin/node` with built-in `node:sqlite`, musl, libstdc++ and libgcc. The server uses short-lived Node processes for SQLite operations. No npm database module or Go driver is needed.

### Saves and recovery

The server writes `data/pcklbl.db`. Compose mounts the same gitignored directory at `/data`. Use one server per database. Rebuilding or recreating the container preserves saves. Back up outside the checkout before deleting it or cleaning ignored files. With the system SQLite CLI, run `sqlite3 data/pcklbl.db ".backup '../pcklbl-backup.db'"`. To restore, stop the server, keep a copy of the current data directory and replace the database from the backup.

Wait for saving to finish before closing the tab. A retry after a lost response cannot apply the same result twice. If another device changed the profile, reload to use the latest save. Unsubmitted results are lost on reload. Match scores come from the browser, so use this on a trusted network only.

Opening `dist/index.html` directly keeps the original offline ranked and practice game with browser-local IndexedDB profiles. Those records stay separate from the server. Story Mode requires the API.

### Controls

Auto Hit and Run start enabled. Auto Footwork starts disabled, so you control movement with WASD. On touch screens it starts enabled.

Auto Hit waits until the ball is level with you or in front, and Auto Footwork drops back behind the bounce of a lob. The ring around your player shows paddle reach and turns yellow when a swing would connect.

- `W` `A` `S` `D` — Move manually. Press `F` to toggle auto footwork. Hold `Shift` to run or check Run for continuous sprinting.
- Arrow keys or mouse — Aim for one shot. Up goes deeper, down goes closer to the net. Auto aim returns after contact. Press `R` to cancel your aim early.
- Click, tap, or `Space` — Release the serve, swing, or advance to the next rally.
- `B` — Toggle Drop serve before release. This is separate from the mid-rally Drop shot.
- `E` or **Jump** — Leap in your movement direction. Without a direction you jump forward toward the nearer sideline.
- `H` — Toggle Auto hit. Serves and rallies advance automatically. You can still aim, select a shot, and swing manually. Auto footwork is independent.
- `5` — Drop arcs into the kitchen and brings you forward with auto footwork. Aim left or right to place it.
- `1` / `2` / `3` / `4` / `5` — Select Drive, Dink, Lob, Smash, or Drop.
- Select Smash before a lob drops. Swing with `Space` or tap the court when the overhead cue appears. Low balls and serves use a drive. Aim deep to clear the net.
- `Esc` — Pause

### Serving and line calls

Use WASD before release to adjust your stance. Keep your feet behind the baseline and within the serving half. Red shoe markers warn of a foot fault. Auto Footwork keeps the starting stance legal. Auto Hit handles release and strike timing.

With Auto Hit off, press Space or tap once to release, then again at **Serve now**. For a volley serve, the paddle must be rising, its top at or below the wrist, and the ball at or below the waist. For a drop serve, wait for at least one bounce. The release bounce does not count toward the two-bounce rule.

After touching the kitchen, plant both feet completely outside before volleying. A rally can stay undecided after the ball dies while a volleyer lands or brakes. Touching the kitchen through momentum still costs the rally.

Wait until the whole ball crosses the net before swinging. A follow-through can cross the plane after contact, but touching the net with your body or paddle during play is a fault. A ball that clips the tape can still land in play.

### Advanced shots

- **Crosscourt dink** — Move wide near the kitchen, select Dink and aim diagonally into the opposite half of the kitchen.
- **Third-shot drop** — Let the return bounce, then use Drop to land the third shot inside the kitchen.
- **Around the post (ATP)** — Select Drive and move outside the sideline before a wide dink bounces. With Auto Hit on and aim reset (R), the player waits for a reachable angle and drives deep down the same line. The ball can pass below net height if its path clears the outside of the post.
- **Erne** — Start outside the kitchen near a sideline, jump diagonally forward and out, and volley before landing. Both shoes must land clear of the kitchen. You can also run around the kitchen.

## Development

Run `npm ci` on a fresh checkout to install the locked frontend dependencies. With the Go server running on port 8080, use `npm run dev` for Vite at http://localhost:5188. Vite proxies API calls to Go. The native server accepts `ADDR` and `DATA_DIR` overrides.

Run `npm test` for Go tests, the TypeScript build and CLI smoke tests. To exercise a running disposable server, run `node hosted-smoke.mjs http://127.0.0.1:8080`. This creates a test profile, plays WASM matches and submits controlled results to exercise every story unlock.

## Limitations

- Ratings are independent of DUPR.
- Serving, kitchen and net calls follow sections 7, 11 and 13 of the [2026 USA Pickleball rulebook](https://usapickleball.org/docs/rules/USAP-Official-Rulebook.pdf?court=2026). The simulation approximates shoe and paddle contact, balance and tape deflections. It omits officiating procedures such as appeals and equipment-related replays.
