import assert from 'node:assert/strict'
import { chapters, bonusTarget } from './src/game/chapters.ts'
import { hostedProfiles } from './src/game/hosted.ts'
import './generated/wasm_exec.js'

// Run against a disposable server. Exercise the actual shipped WASM and client adapter.
const base = new URL(process.argv[2])
const request = globalThis.fetch
globalThis.fetch = (path, options) => request(new URL(path, base), options)
const html = await (await fetch('/')).text()
const bytes = Buffer.from(html.match(/data:application\/wasm;base64,([a-z0-9+/=]+)/i)[1], 'base64')
const go = new Go()
const { instance } = await WebAssembly.instantiate(bytes, go.importObject)
void go.run(instance)
const step = command => JSON.parse(parkStep(JSON.stringify(command)))
const store = await hostedProfiles()
const player = await store.create('Test ' + Date.now())
const stale = structuredClone(player)
for (const Mode of [0, 1]) {
  let game = step({ Start: true, Mode, Career: player.career })
  for (let t = 0; t < 30000 && game.Phase !== 'over'; t++) game = step({ Dt: .05, AutoHit: true, Run: true })
  assert.equal(game.Phase, 'over')
  await store.save(player, game.Career, game)
  // Native and WASM math.Pow can round the final bit differently.
  for (const [index, { R, ...stats }] of player.career.entries()) {
    const { R: predicted, ...expected } = game.Career[index]
    assert.ok(Math.abs(R - predicted) < 1e-12)
    assert.deepEqual(stats, expected)
  }
}
await assert.rejects(store.save(stale, stale.career), /another device/)
await store.save(player, player.career)
assert.ok(player.career.every(r => r.R === 3 && r.ResetAt === 1 && r.N === 1))
assert.deepEqual((await hostedProfiles()).profiles.get(player.name), player)
console.log('Hosted ranked singles, doubles, stale save, reset and reload passed', player.name)

const ranked = structuredClone(player.career)
const choose = action => store.save(player, player.career, undefined, action)
await assert.rejects(choose('shoes'), /Invalid story/)
assert.equal(chapters.length, 30)
for (const [chapter, [, , draw]] of chapters.entries()) {
  if (chapter === 2) {
    await choose('Tess')
    await assert.rejects(choose('Mika'), /Invalid story/)
  }
  const game = step({ Start: true, Story: player.story, Career: player.career })
  assert.equal(game.Ranked, false)
  assert.equal(game.Story.Chapter, chapter)
  assert.equal(game.Names.slice(2).filter(Boolean).join(' & '), draw)
  assert.equal(game.Mode, Number(draw.includes(' & ')))
  if (game.Mode) assert.equal(game.Names[1], 'Tess')
  let end = game
  for (let t = 0; t < 50000 && end.Phase !== 'over'; t++) end = step({ Dt: .05, Manual: true, AutoHit: true, Run: true })
  assert.equal(end.Phase, 'over')
  assert.deepEqual(end.Career, ranked)
  console.log('Chapter', chapter + 1, end.Names[2], end.Score)
  if (!chapter) {
    await store.save(player, ranked, { ...end, Score: [0, 11] })
    assert.equal(player.story.Losses, 1)
    assert.equal(player.story.Coins, 0)
  }
  // Guarantee coverage of every unlock even when the simulated player loses.
  await store.save(player, ranked, { ...end, Score: [11, 5], Best: bonusTarget(chapter) })
  assert.equal(player.story.Chapter, chapter + 1)
  if (chapter < 4) await choose(['shoes', 'paddle', 'kit', 'reflexes'][chapter])
  assert.deepEqual((await hostedProfiles()).profiles.get(player.name), player)
}
assert.deepEqual(player.career, ranked)
assert.equal(player.story.Coins, 4100)
assert.equal(player.story.Bonuses, 30)
assert.ok(player.story.Kit && player.story.Reflexes && player.story.Shoes && player.story.Paddle)
console.log('Campaign, upgrades and ranked isolation passed')
