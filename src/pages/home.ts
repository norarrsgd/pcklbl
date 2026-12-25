import type { Career } from '../game/engine'

export function mainMenu(career: () => Career | undefined, enter: (mode: number, practice: boolean) => void) {
  const home = document.getElementById('home')!
  const match = document.getElementById('match')!
  const form = document.querySelector<HTMLFormElement>('#setup')!
  const resume = document.querySelector<HTMLButtonElement>('#resume')!
  const mode = () => Number(form.querySelector<HTMLInputElement>('input:checked')!.value)

  function record() {
    const rank = career()?.[mode()]
    form.querySelectorAll<HTMLButtonElement>('#ranked,#practice').forEach(button => button.disabled = !rank)
    if (!rank) {
      document.getElementById('record')!.textContent = 'Select or create a player to start.'
      return
    }
    const rating = rank.N > rank.ResetAt ? rank.R.toFixed(3) : 'Unrated'
    document.getElementById('record')!.textContent =
      rating + ' · ' + rank.W + ' wins · ' + (rank.N - rank.W) + ' losses'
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
