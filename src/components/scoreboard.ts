import type { Frame } from '../game/engine'

export function scoreboard(g: Frame) {
  const rank = g.Career[g.Mode]
  const ready = g.Phase === 'ready', serving = g.Server === 0
  const format = g.Mode ? 'DOUBLES' : 'SINGLES'
  const tier = g.Ranked ? (rank.N < 5 ? 'PLACEMENT ' + (rank.N + 1) + '/5' : 'RANKED') : 'PRACTICE'
  const fields = {
    name: g.Rival + (g.Mode ? ' +1' : ''), them: g.Opp.toFixed(3),
    points: g.Score.join(' : '), you: rank.N ? rank.R.toFixed(3) : 'NR',
    meta: tier + ' · ' + format + ' · TO 11', message: g.Message,
    hit: ready ? (serving ? 'Serve →' : 'Ready →') : g.Phase === 'live' ? 'Swing' : 'Next rally →',
    hint: ready ? (serving ? 'Aim diagonally beyond the kitchen. Press Space or tap Serve.' : 'Start the rally. Let the serve and return bounce before volleying.') : 'Swing when your ring turns yellow. Aim at open space or leave an out ball.'
  }
  for (const [id, value] of Object.entries(fields)) {
    const el = document.getElementById(id)!
    if (el.textContent !== value) el.textContent = value
  }
}
