import type { Point } from '../game/engine'

export function controls(canvas: HTMLCanvasElement, dialog: HTMLDialogElement, pause: () => void) {
  const keys = new Set<string>()
  const assist = document.querySelector<HTMLInputElement>('#assist')!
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
    const Y = ((e.clientY - rect.top) * 1080 / rect.height - 540) / 18
    aim = Y < -.4 ? { X: ((e.clientX - rect.left) * 960 / rect.width - 480) / 26, Y: Math.max(-25, Y) } : undefined
  }
  canvas.onpointermove = e => { if (e.pointerType === 'mouse') point(e) }
  canvas.onpointerdown = e => { point(e); hit = true }
  window.onkeydown = e => {
    if (dialog.open || e.metaKey || e.ctrlKey || e.altKey) return
    const k = e.key.toLowerCase()
    if (k === ' ') e.preventDefault()
    if (e.repeat) return
    keys.add(k)
    if (k === ' ') hit = true
    if (/^[123]$/.test(k)) choose(['Drive', 'Soft', 'Lob'][+k - 1])
    if (k === 'escape') { e.preventDefault(); pause() }
  }
  window.onkeyup = e => keys.delete(e.key.toLowerCase())
  return {
    reset() { keys.clear(); hit = false; aim = undefined; choose('Drive') },
    read() {
      const input = {
        DX: +keys.has('d') - +keys.has('a'), DY: +keys.has('s') - +keys.has('w'),
        Aim: aim, Shot: shot, Hit: hit, Manual: !assist.checked
      }
      hit = false
      return input
    }
  }
}
