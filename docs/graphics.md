# Match graphics

Both court views consume the same `Frame` from Go/WASM. Phaser remains the match loop; `components/graphics.ts` selects the renderer, keeps the latest frame for fallback, and routes pointer picking to the active view. The 2D canvas stays the input surface while a pointer-transparent WebGL2 canvas draws 3D. The Phaser court texture and cached 2D background are allocated lazily and released during 3D play; the input surface and game loop stay active. Switching to 2D immediately disposes the inactive WebGL canvas and its resources; switching back constructs a fresh view. Loss of WebGL or a rendering exception disables 3D for that session and redraws the last frame in 2D.

- `three/space.ts`: camera, adaptive framing, projection and inverse ground-plane picking.
- `three/pose.ts`: reusable pose/vector buffers with visual joint positions driven by engine shoe placement, airborne lift, pending swing and hit contact.
- `three/athlete.ts`: original articulated character transforms rendered in reusable instanced batches.
- `three/batch.ts`: batches compatible static meshes and dynamic opaque athlete parts without changing their geometry, transforms, material parameters or shadow flags.
- `three/arena.ts`: regulation court geometry and original local procedural stadium graphics.
- `three/match-scene.ts`: players, ball, serve/aim/reach/bounce cues and fixed-size trail.
- `three/court.ts`: WebGL rendering surface, capped pixel ratio, resize observation, instanced/geometry/texture/context disposal and fallback notification.

The scene is visual only: no rendering value can award a point or change collision rules. No remote assets or new network API are required. Three.js and its development types use exact versions in package.json and integrity-locked npm metadata.

Run `npm test` for the existing Go, WASM and TypeScript checks plus the graphics smoke tests. Verify a browser on a real target device by starting a doubles practice match, aiming at the far court, moving and swinging, toggling 2D/3D, pausing and resuming. Confirm sustained device frame rate and thermal behavior before making a performance guarantee. Headless software rendering and viewport emulation are not a physical iPhone performance test.
