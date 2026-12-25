import type { Point } from '../game/engine'
import { unproject } from './projection.ts'

export function controls(canvas: HTMLCanvasElement, dialog: HTMLDialogElement, pause: () => void, target: () => Point) {
  const keys = new Set<string>()
  const assist = document.querySelector<HTMLInputElement>('#assist')!
  const autoHit = document.querySelector<HTMLInputElement>('#autoHit')!
  const run = document.querySelector<HTMLInputElement>('#run')!
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-s]')
  let aim: Point | undefined, hit = false, shot = 'Drive'

  function choose(kind: string) {
    shot = kind
    buttons.forEach(button => button.classList.toggle('active', button.dataset.s === shot))
  }
  buttons.forEach(button => button.onclick = () => choose(button.dataset.s!))
  choose(shot)
  document.querySelector<HTMLButtonElement>('#hit')!.onclick = () => { hit = true }

  function point(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    const { X, Y } = unproject(
      (e.clientX - rect.left - canvas.clientLeft) * canvas.width / canvas.clientWidth,
      (e.clientY - rect.top - canvas.clientTop) * canvas.height / canvas.clientHeight
    )
    aim = Y < -.4 ? { X, Y: Math.max(-25, Y) } : undefined
  }
  canvas.onpointermove = e => { if (e.pointerType === 'mouse') point(e) }
  canvas.onpointerdown = e => { point(e); hit = true }
  function moveAim(key: string) {
    const { X, Y } = aim ?? target()
    const dx = key === 'arrowright' ? 1 : key === 'arrowleft' ? -1 : 0
    const dy = key === 'arrowdown' ? 1 : key === 'arrowup' ? -1 : 0
    aim = {
      X: Math.max(-10, Math.min(10, X + dx)),
      Y: Math.max(-22, Math.min(-1, Y + dy))
    }
  }
  window.onkeydown = e => {
    if (dialog.open || e.metaKey || e.ctrlKey || e.altKey) return
    const k = e.key.toLowerCase()
    if (k.startsWith('arrow')) {
      e.preventDefault()
      moveAim(k)
      return
    }
    if (k === ' ') {
      if (e.target === assist || e.target === autoHit || e.target === run) return
      e.preventDefault()
    }
    if (e.repeat) return
    if ('wasd'.includes(k) || k === 'shift') keys.add(k)
    if (k === 'h') autoHit.checked = !autoHit.checked
    if (k === 'r') aim = undefined
    if (k === 'f') assist.checked = !assist.checked
    if (k === ' ') hit = true
    if (/^[1-5]$/.test(k)) choose(['Drive', 'Dink', 'Lob', 'Smash', 'Drop'][+k - 1])
    if (k === 'escape') { e.preventDefault(); pause() }
  }
  window.onkeyup = e => keys.delete(e.key.toLowerCase())
  window.addEventListener('blur', () => { keys.clear(); hit = false })
  return {
    reset() { keys.clear(); hit = false; aim = undefined; choose('Drive') },
    read() {
      const input = {
        DX: +keys.has('d') - +keys.has('a'), DY: +keys.has('s') - +keys.has('w'),
        AutoHit: autoHit.checked, Run: run.checked || keys.has('shift'),
        Aim: aim, Shot: shot, Hit: hit, Manual: !assist.checked
      }
      hit = false
      return input
    }
  }
}
