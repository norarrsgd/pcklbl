import type { Frame } from '../game/engine'

export function showCareer(dialog: HTMLDialogElement, game: Frame, available: boolean) {
  const { Career, Phase, Mode, Score, Ranked, Before, Best, Faults, Rallies } = game
  const ended = Phase === 'over'
  const result = Score[0] > Score[1] ? 'Victory' : 'Defeat'
  const change = Ranked ? '<p>Park rating ' + Before.toFixed(3) + ' → ' + Career[Mode].R.toFixed(3) + '</p>' : 'Practice game'
  const title = ended ? '<h2>' + result + ' · ' + Score.join('–') + '</h2><p>' + Rallies + ' rallies · Longest ' + Best + ' shots · Your faults ' + Faults + '</p>' + change : '<h2>Park career</h2>'
  dialog.querySelector('article')!.innerHTML = title +
    Career.map((r, i) => '<p><b>' + (i ? 'Doubles' : 'Singles') + '</b> · ' + (r.N > r.ResetAt ? r.R.toFixed(3) : 'NR') + ' · ' + r.W + 'W ' + (r.N - r.W) + 'L · Best rally ' + r.Best + '</p>').join('') +
    '<button id="resetRatings">Reset rankings</button>' +
    '<p>Local game ratings only. ' + (available ? '' : 'Storage unavailable. Progress lasts this session.') + '</p><hr><b>New match</b>' +
    (ended ? '' : '<p>Starting over discards this unfinished game.</p>') +
    ['Ranked singles', 'Ranked doubles', 'Practice singles', 'Practice doubles'].map((s, i) => '<button data-mode="' + i + '">' + s + '</button>').join('')
  dialog.querySelector('#close')!.textContent = ended ? 'Next game' : 'Resume'
  dialog.showModal()
}
