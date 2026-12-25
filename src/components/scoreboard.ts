import { chapters } from '../game/chapters.ts'
import type { Frame } from '../game/engine'

export function scoreboard(g: Frame, autoHit = false) {
  const rank = g.Career[g.Mode]
  const ready = g.Phase === 'ready', serving = g.Server === 0
  const format = g.Mode ? 'DOUBLES' : 'SINGLES'
  document.getElementById('partnerRow')!.hidden = !g.Mode
  document.getElementById('opponentRow')!.hidden = !g.Mode
  const games = rank.N - rank.ResetAt
  const tier = g.Story ? 'STORY ' + (g.Story.Chapter + 1) + '/' + chapters.length : g.Ranked ? (games < 5 ? 'PLACEMENT ' + (games + 1) + '/5' : 'RANKED') : 'PRACTICE'
  let hit = g.Phase === 'live' ? 'Swing' : g.Phase === 'settling' ? 'Landing…' : 'Next rally →'
  let hint = autoHit ? 'Auto hit is on. Choose your shot and aim. Press H to switch to manual.' :
    'Swing when your ring turns yellow. Aim at open space or leave an out ball.'
  if (ready) {
    hit = serving ? (g.Released ? 'Strike' : g.DropServe ? 'Drop ball' : 'Toss ball') : 'Ready →'
    if (g.Released && serving) hit = autoHit ? 'Serving…' : g.ServeReady ? 'Serve now' : 'Wait…'
    hint = !serving ? 'Let the serve bounce before returning it.' :
      autoHit ? 'WASD adjusts your stance. B toggles drop serve. Auto hit handles timing.' :
      'WASD adjusts your stance. Tap once to release, then again on “Serve now”.'
  }
  const fields = {
    partner: g.Names[1], partnerRank: g.Before.toFixed(3),
    name: g.Names[2], them: g.Opp.toFixed(3),
    opponent: g.Names[3], opponentRank: g.Opp.toFixed(3),
    points: g.Score.join(' : '), you: games ? rank.R.toFixed(3) : 'NR',
    meta: tier + ' · ' + format + ' · TO 11', message: g.CanSmash ? (autoHit ? 'Overhead ready · 4' : 'Overhead ready · 4 + Space') : g.Message,
    hit, hint
  }
  for (const [id, value] of Object.entries(fields)) {
    const el = document.getElementById(id)!
    if (el.textContent !== value) el.textContent = value
  }
}
