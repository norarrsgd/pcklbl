import { chapters } from '../game/chapters.ts'
import type { Frame, Point } from '../game/engine'
import type { Profile } from '../game/storage'
import { unproject } from './projection.ts'

export function controls(canvas: HTMLCanvasElement, dialog: HTMLDialogElement, pause: () => void, target: () => Point, pointAt: (x: number, y: number) => Point | undefined = unproject) {
  const keys = new Set<string>()
  const assist = document.querySelector<HTMLInputElement>('#assist')!
  const panel = document.querySelector<HTMLDialogElement>('#comic')!
  const pad = document.querySelector<HTMLElement>('#movePad')!
  let profile: Profile | undefined
  let finger: number | undefined
  let padX = 0, padY = 0
  function release() {
    keys.clear()
    jump = hit = false
    finger = undefined
    padX = padY = 0
  }
  function steer(e: PointerEvent) {
    if (finger !== e.pointerId) return
    const rect = pad.getBoundingClientRect()
    const x = (e.clientX - rect.left) / rect.width - .5
    const y = (e.clientY - rect.top) / rect.height - .5
    const distance = Math.hypot(x, y)
    padX = distance > .08 ? x / distance : 0
    padY = distance > .08 ? y / distance : 0
  }
  pad.onpointermove = steer
  pad.onpointerdown = e => {
    if (finger !== undefined) return
    finger = e.pointerId
    pad.setPointerCapture(finger)
    steer(e)
  }
  pad.onlostpointercapture = e => {
    if (finger !== e.pointerId) return
    finger = undefined
    padX = padY = 0
  }
  const autoHit = document.querySelector<HTMLInputElement>('#autoHit')!
  const dropServe = document.querySelector<HTMLInputElement>('#dropServe')!
  const run = document.querySelector<HTMLInputElement>('#run')!
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-s]')
  let aim: Point | undefined, hit = false, jump = false, shot = 'Drive'

  function choose(kind: string) {
    shot = kind
    buttons.forEach(button => button.classList.toggle('active', button.dataset.s === shot))
  }
  buttons.forEach(button => button.onclick = () => choose(button.dataset.s!))
  choose(shot)
  document.querySelector<HTMLButtonElement>('#hit')!.onclick = () => { hit = true }

  document.querySelector<HTMLButtonElement>('#jump')!.onclick = () => { jump = true }

  function point(e: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    const mapped = pointAt(
      (e.clientX - rect.left - canvas.clientLeft) * canvas.width / canvas.clientWidth,
      (e.clientY - rect.top - canvas.clientTop) * canvas.height / canvas.clientHeight
    )
    aim = mapped && mapped.Y < -.4 ? { X: mapped.X, Y: Math.max(-25, mapped.Y) } : undefined
  }
  canvas.onpointermove = e => { if (e.pointerType === 'mouse') point(e) }
  canvas.onpointerdown = e => { point(e); hit = true }
  const arrows: Record<string, [number, number]> = {
    arrowright: [1, 0], arrowleft: [-1, 0], arrowdown: [0, 1], arrowup: [0, -1]
  }
  let tapRemaining = 0
  function moveAim(dx: number, dy: number) {
    const { X, Y } = aim ?? target()
    aim = {
      X: Math.max(-10, Math.min(10, X + dx)),
      Y: Math.max(-22, Math.min(-1, Y + dy))
    }
  }
  function resetAim() {
    aim = undefined
    for (const key of keys) if (key.startsWith('arrow')) keys.delete(key)
  }
  window.onkeydown = e => {
    if (canvas.closest?.('[hidden]') || dialog.open || panel.open || e.metaKey || e.ctrlKey || e.altKey) return
    const k = e.key.toLowerCase()
    if (arrows[k]) {
      e.preventDefault()
      if (!e.repeat) {
        keys.add(k)
        moveAim(...arrows[k])
        tapRemaining = .06
      }
      return
    }
    if (k === ' ') {
      if ((e.target as HTMLElement | null)?.matches?.('input[type="checkbox"]')) return
      e.preventDefault()
    }
    if (e.repeat) return
    if ('wasd'.includes(k) || k === 'shift') keys.add(k)
    if (k === 'b') dropServe.checked = !dropServe.checked
    if (k === 'e') jump = true
    if (k === 'h') autoHit.checked = !autoHit.checked
    if (k === 'r') resetAim()
    if (k === 'f' && !assist.disabled) assist.checked = !assist.checked
    if (k === ' ') hit = true
    if (/^[1-5]$/.test(k)) choose(['Drive', 'Dink', 'Lob', 'Smash', 'Drop'][+k - 1])
    if (k === 'escape') { e.preventDefault(); pause() }
  }
  window.onkeyup = e => keys.delete(e.key.toLowerCase())
  window.addEventListener('blur', release)
  return {
    footwork(selected?: Profile, inStory = false) {
      const switched = selected !== profile
      profile = selected
      const progress = profile?.story
      assist.disabled = inStory || progress?.Chapter !== chapters.length
      if (switched || assist.disabled) assist.checked = false
      document.querySelector('#assistLabel')!.textContent = !assist.disabled ? 'Auto footwork' :
        inStory ? 'Manual movement · Story' : progress ? 'Auto footwork · Win all 30 chapters' : 'Auto footwork · Hosted Story required'
    },
    afterStep(previous: Frame, current: Frame) {
      if (current.Ball.Last === 0 && current.Ball.Shots > previous.Ball.Shots) resetAim()
    },
    reset() { release(); aim = undefined; choose('Drive') },
    read(dt = 0) {
      const elapsed = Math.min(dt, .05)
      const held = Math.max(0, elapsed - tapRemaining)
      tapRemaining = Math.max(0, tapRemaining - elapsed)
      const dx = +keys.has('arrowright') - +keys.has('arrowleft')
      const dy = +keys.has('arrowdown') - +keys.has('arrowup')
      if (held > 0 && (dx || dy)) {
        const distance = 44 * held / Math.hypot(dx, dy)
        moveAim(dx * distance, dy * distance)
      }
      const input = {
        DX: padX || +keys.has('d') - +keys.has('a'), DY: padY || +keys.has('s') - +keys.has('w'),
        Jump: jump, DropServe: dropServe.checked, AutoHit: autoHit.checked, Run: run.checked || keys.has('shift'),
        Aim: aim, Shot: shot, Hit: hit, Manual: assist.disabled || !assist.checked
      }
      jump = hit = false
      return input
    }
  }
}
