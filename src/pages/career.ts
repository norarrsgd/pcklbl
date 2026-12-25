import { bonusTarget } from '../game/chapters.ts'
import type { Frame } from '../game/engine'

export function showCareer(dialog: HTMLDialogElement, game: Frame, available: boolean) {
  const { Career, Phase, Mode, Score, Ranked, Before, Best, Faults, Rallies, Story } = game
  const ended = Phase === 'over'
  const won = Score[0] > Score[1]
  let title = '<h2>Paused</h2>'
  if (ended) {
    title = `<h2>${won ? 'Victory' : 'Defeat'} · ${Score.join('–')}</h2>
      <p>${Rallies} rallies · Longest ${Best} shots · Your faults ${Faults}</p>`
    if (Story) {
      const coins = Best >= bonusTarget(Story.Chapter) ? 150 : 100
      title += won ? 'Chapter won · +' + coins + ' coins' : 'Try this chapter again. Your upgrades stay with you.'
    } else {
      title += Ranked ? '<p>Park rating ' + Before.toFixed(3) + ' → ' + Career[Mode].R.toFixed(3) + '</p>' : 'Practice game'
    }
  }
  const options = Story ? '<p>Road to Pro · Chapter ' + (Story.Chapter + 1) + '</p>' :
    (available ? '' : '<p>Storage unavailable. Progress lasts this session.</p>') + '<hr><b>New match</b>' +
    (ended ? '' : '<p>Starting over discards this unfinished game.</p>') +
    ['Ranked singles', 'Ranked doubles', 'Practice singles', 'Practice doubles'].map((s, i) => '<button data-mode="' + i + '">' + s + '</button>').join('')
  dialog.querySelector('article')!.innerHTML = title + options
  dialog.querySelector('#close')!.textContent = ended ? (Story ? 'Road to Pro' : 'Next game') : 'Resume'
  dialog.showModal()
}
