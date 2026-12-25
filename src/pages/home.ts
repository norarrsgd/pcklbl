import type { Career } from '../game/engine'

export function mainMenu(career: () => Career | undefined, enter: (mode: number, practice: boolean, story?: boolean) => void, reset: () => void) {
  const home = document.getElementById('home')!
  const match = document.getElementById('match')!
  const form = document.querySelector<HTMLFormElement>('#setup')!
  const resume = document.querySelector<HTMLButtonElement>('#resume')!
  const mode = () => Number(form.querySelector<HTMLInputElement>('input:checked')!.value)

  const resetRatings = document.getElementById('resetRatings') as HTMLButtonElement
  function record() {
    const ranks = career()
    form.querySelectorAll<HTMLButtonElement>('#ranked,#practice').forEach(button => button.disabled = !ranks)
    resetRatings.disabled = !ranks
    document.getElementById('record')!.textContent = ranks ? ranks.map((r, i) => (i ? 'Doubles' : 'Singles') + ' · ' +
      (r.N > r.ResetAt ? r.R.toFixed(3) : 'NR') + ' · ' + r.W + 'W ' + (r.N - r.W) + 'L · Best rally ' + r.Best).join('\n') :
      'Select or create a player to start.'
  }
  resetRatings.onclick = () => {
    if (!confirm('Reset singles and doubles rankings for ' + document.getElementById('playerName')!.textContent + '? Wins, losses and best rallies will stay.' +
      (resume.hidden ? '' : ' The paused match will be discarded.'))) return
    // A paused match still holds the old rankings, so it cannot be resumed.
    resume.hidden = true
    reset()
    record()
  }
  function openCourt() {
    home.hidden = true
    match.hidden = false
  }
  form.onchange = record
  form.onsubmit = e => {
    e.preventDefault()
    if (!career()) return
    if (!resume.hidden && !confirm('Start a new match and discard the paused match?')) return
    openCourt()
    enter(mode(), e.submitter?.id === 'practice')
  }
  resume.onclick = openCourt
  record()
  return {
    get visible() { return !home.hidden },
    playStory() {
      if (!resume.hidden && !confirm('Discard the paused match to start this chapter?')) return
      openCourt()
      enter(0, false, true)
    },
    changePlayer() {
      if (!resume.hidden && !confirm('Switch players and discard the paused match?')) return false
      resume.hidden = true
      return true
    },
    record,
    show(canResume: boolean) {
      resume.hidden = !canResume
      match.hidden = true
      home.hidden = false
      record()
      if (canResume) resume.focus()
      else form.querySelector<HTMLInputElement>('input:checked')!.focus()
    }
  }
}
