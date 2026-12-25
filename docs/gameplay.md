# Gameplay and client constraints

## Timing and contact

In `engine/game.go`, `Game.Step` checks a press against the visible ball before advancing time. Dividing each frame into equal steps bounded by `maxTick` keeps contact timing consistent across display rates.

In `engine/rally.go`, `Game.reachable` reserves sound capacity before saving state so predicted bounces can reuse the buffer. `Game.rehearse` assumes the player can stop steering immediately. It leaves four ticks of margin at the end of the swing so the first green cue still gives the player time to connect. A late press can succeed without a cue. In `engine/timing_test.go`, `TestCueMatchesPress` uses the same step size and allows that asymmetry. `TestRehearsalLeavesGameAlone` warms the buffer before taking its snapshot.

`TestFlightAcrossFrameRates` compares half a second because every tested rate gives a whole number of frames. The net case allows a larger difference because the dead ball begins falling at the end of the collision step. In `Game.advance` the rebound happens before the landing call so even a dead ball can keep rolling.

In `engine/net.go`, `Ball.paddleFault` allows follow-through above the tape. `Game.netContact` also checks the forward sweep of a missed stroke.

## Shot selection and movement

- In `engine/rally.go`, `Game.strike` uses gravity of 32 ft/s². Capping flight time prevents short lobs from hanging above the court. Short targets and flat overheads can hit the net. An around-the-post shot bypasses the net-height constraint. In `Game.waitForATP`, the line from the target past the post sets the earliest opening for that shot.
- `Game.contact` delays automatic swings behind the player unless a second bounce, a falling overhead or a receding ball threatens to end the opportunity. `Game.footwork` gives manual movement a brief acceleration ramp and immediate stopping. Assisted movement leaves braking room outside the kitchen before a volley. For lobs, get behind the bounce for a return or move under the descending ball for a smash.
- In `engine/footwork.go`, `Player.leap` defaults to a forward jump toward the nearer sideline so touch players can jump without directional keys.
- In `engine/singles.go`, `Game.singlesShot` uses soft shots to buy time or draw a deep player forward. A shorter passing drive gives the opponent less time to close the angle. In `engine/doubles.go`, `Game.doublesTarget` makes gap selection less reliable at lower skill levels. `Game.doublesCover` shifts the pair toward the ball while preserving coverage on the opposite side.

In `engine/game_test.go`, `TestSinglesRotation` expects the far team's right service box at negative world X on an even score. `TestDoublesRotation` checks the opening exception where the first loss ends service. `TestWideBounceToATP` places the bounce just inside the sideline so it kicks past the post on either side.

## Camera and animation

`project` and `unproject` in `src/components/projection.ts` share the net as their reference. In `src/components/court.ts`, `court` draws far to near for occlusion. A missed smash can pass the camera before bouncing twice. Skip projection at and beyond the camera plane. The court needs enough runoff on both sides to show a player going around either post. The reach ring represents 3.35 feet and turns lime for a playable swing. Contact effects use the same events as audio.

In `src/components/athlete.ts`, `athletes` maps a foot to 34 sprite units across, 17 vertically and 14.8 in depth. Players hold the paddle on their right and serve from their left hand, so the screen offsets reverse for opponents. `blend` takes the shortest turn between poses. Hold the recorded contact briefly before following through, compensate for torso lean to keep the paddle on the ball, and offset foreshortened overheads so the torso cannot hide them. A buffered swing also needs visible motion before contact.

## Audio

`courtAudio.enable` in `src/game/audio.ts` creates or resumes audio during a match start or checkbox gesture to respect browser autoplay restrictions.

In `src/game/effects.ts`, `Recipe` uses seconds for duration and attack, hertz for noise band edges, a normalized absolute peak and a flutter depth from zero to one. `render` subtracts two low-pass outputs to shape seeded noise and applies raised-cosine fades to avoid clicks at either end. In `makeEffects`, the regular hit combines a hollow pop with a plastic tick. A dink is lower and quieter, a smash adds a bright crack over a thump, a bounce is short and dry, and the net combines a muffled rustle with a cord impact.

## Saves and smoke tests

- `bundle.mjs` inlines assets in `html` so a local file can start without fetching modules. In `src/game/storage.ts`, `openProfiles` treats legacy storage as optional because local files can lack access to it.
- In `src/pages/match.ts`, `play` pauses the match while the career menu is open. In `src/pages/home.ts`, `mainMenu` discards the paused match on a confirmed reset because its frame still contains the old rankings.
- In `cmd/server/main.go`, `routes` checks for a repeat of the last submission before checking the revision. A retry after a lost response must return the saved profile without awarding another result.
- Run `hosted-smoke.mjs` against a disposable server. It creates a profile and submits winning scores through `store.save` to cover every unlock regardless of simulated losses. The ranked comparison allows a difference below 1e-12 because native and WebAssembly implementations of `math.Pow` can round differently.
- In `smoke.mjs`, the `poses` cases cover both player orientations through contact and follow-through. The `smash` and `project` cases check camera clipping and sideline clearance. Switching champions requires a fresh opt-in to assisted footwork. The `dropped` case checks that a drop serve consumes its bounce on contact, independently of the rally Drop shot.

## Regression fixtures

In `engine/game_test.go`, `newGame` replaces the randomized opponent rating with the player's rating to make the opening matchup repeatable. `TestLobOverKitchenPlayer` and `TestManualLobContact` guard against swinging too far behind the body when chasing a lob or standing still. In `engine/timing_test.go`, `TestPressMeetsVisibleBall` checks contact before the next step can carry the ball away. `TestCueMatchesPress` checks legal contact even when the net, a bounce or the kitchen can intervene.
