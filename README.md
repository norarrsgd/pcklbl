# pcklbl

Single-player pickleball for a trusted home network. Phaser and Go WebAssembly run every rally in the browser. Three.js renders the same match state as an original real-time 3D court. The Go server serves the game and saves family profiles to SQLite. There are no accounts or passwords. Anyone who can reach the server can play as any profile and reset rankings.

## Play

With the existing Go 1.27.5+, Node.js 26 and npm dependencies installed, run from the checkout root.

```sh
npm run build
npm start
```

Open http://localhost:8080 or use the host's LAN address from another device. Select or create a player, then choose ranked singles, ranked doubles, practice or Story Mode. Esc opens the pause menu. A paused match stays in the current tab until you reload, change players or start another match.

### Graphics

3D graphics start enabled on WebGL2-capable browsers. The `3D graphics` option switches to the original 2D court without restarting the match. Unsupported or lost WebGL contexts fall back to 2D. The 3D camera and pointer picking share one projection, and the athletes use the engine’s foot, jump and contact coordinates. No remote art or model downloads are required, including when playing the single-file offline build.

### Road to Pro

Play 30 hosted chapters from Maple Park through the tour championship and international circuit. Existing hosted saves with seven wins continue at chapter eight. Pick Mika for drives or Tess for dinks before chapter three. That partner stays with you for the remaining doubles matches.

Story Mode always uses manual movement with WASD or the on-court touch pad. Each chapter pauses for a short comic break when the combined score reaches five points. Each win earns 100 coins. Meeting the chapter's rally target in a win adds 50, scaling from 6 shots in chapter one up to 20 shots from chapter eight onward.

Spend 100 coins per item on court shoes for faster movement, a carbon paddle for harder smashes, reaction drills for a quicker first step or the Lagoon kit jersey. Purchases apply when a new story match starts. Losing lets you retry the chapter with your coins and upgrades intact.

Winning all 30 chapters unlocks optional Auto Footwork for that profile in ranked and practice matches.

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

Opening `dist/index.html` directly keeps the original offline ranked and practice game with browser-local IndexedDB profiles. Those records stay separate from the server. Story Mode requires the API, so Auto Footwork stays locked offline.

### Controls

Auto Hit and Run start enabled. Auto Footwork starts off and is only available for profiles that completed all 30 hosted Road to Pro chapters. It stays disabled during Story Mode and resets to off whenever you switch profiles.

On touch devices, drag the on-court **Move** pad to steer manually. Keyboard players move with WASD.

The ring around your player shows paddle reach over a short swing window. It turns yellow when pressing swing now would legally meet the ball, though continued manual movement can still change reach. Overhead cues light up for balls between 5.5 and 9 feet high in reach. Select Smash before a lob drops and swing on the cue.

Auto Hit waits until the ball is level with you or in front unless a second bounce, falling overhead or receding ball forces an early swing. It also holds briefly on wide dinks when waiting opens an ATP drive. Unlocked Auto Footwork drops back behind the bounce of a lob.

In singles, opponents read your momentum to pick a target, sometimes hit behind a recovering player and mix lobs, drops, dinks and passing drives around your position. They hold deep on serve, shade toward the line after wide shots and close forward behind drops or deep drives.

In doubles, both your opponent and partner weigh the open sidelines and the gap between defenders, use low resets, and coordinate which player chases the ball while the other shifts to cover space.

- `W` `A` `S` `D` or touch **Move** pad — Move manually. Press `F` to toggle auto footwork when unlocked. Hold `Shift` to run or check Run for continuous sprinting.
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

Run `npm test` for Go tests, the TypeScript build, CLI smoke tests and 3D frame, camera, rig and fallback contracts. To exercise a running disposable server, run `node hosted-smoke.mjs http://127.0.0.1:8080`. This creates a test profile, plays WASM matches and submits controlled results to exercise every story unlock.

## Limitations

- Ratings are independent of DUPR.
- Serving, kitchen and net calls follow sections 7, 11 and 13 of the [2026 USA Pickleball rulebook](https://usapickleball.org/docs/rules/USAP-Official-Rulebook.pdf?court=2026). The simulation approximates shoe and paddle contact, balance and tape deflections. It omits officiating procedures such as appeals and equipment-related replays.
