import Phaser from 'phaser'
import { controls } from '../components/controls'
import { court } from '../components/court'
import { scoreboard } from '../components/scoreboard'
import { showCareer } from './career'
import { loadEngine } from '../game/engine'
import { openCareer } from '../game/storage'

export async function play() {
  const [step, store] = await Promise.all([loadEngine(), openCareer()])
  const canvas = document.querySelector('canvas')!
  const dialog = document.querySelector('dialog')!
  let frame = step({ Start: true, Career: store.career })

  const input = controls(canvas, dialog, pause, () => frame.Target)
  let autoHit = input.read().AutoHit
  function pause() {
    input.reset()
    showCareer(dialog, frame, store.available)
  }
  function start(mode: number, practice: boolean, resetRatings = false) {
    input.reset()
    frame = step({ Start: true, Mode: mode, Practice: practice, ResetRatings: resetRatings })
    scoreboard(frame, autoHit)
  }
  document.querySelector<HTMLButtonElement>('#pause')!.onclick = pause
  document.querySelector<HTMLButtonElement>('#career')!.onclick = pause
  dialog.querySelector('article')!.onclick = e => {
    if (!(e.target instanceof HTMLButtonElement)) return
    if (e.target.id === 'resetRatings') {
      if (!confirm('Reset singles and doubles to unrated and restart the match? Wins, losses and best rallies will stay.')) return
      start(frame.Mode, !frame.Ranked, true)
      void store.save(frame.Career).catch(() => {
        store.available = false
        alert('The reset only applies to this session. Browser storage failed.')
      })
      showCareer(dialog, frame, store.available)
      return
    }
    const mode = Number(e.target.dataset.mode)
    start(mode % 2, mode >= 2)
    dialog.close()
  }
  dialog.querySelector<HTMLButtonElement>('#close')!.onclick = () => dialog.close()
  dialog.onclose = () => { if (frame.Phase === 'over') start(frame.Mode, !frame.Ranked) }
  window.addEventListener('blur', () => { if (!dialog.open && frame.Phase === 'live') pause() })
  scoreboard(frame, autoHit)

  class Park extends Phaser.Scene {
    private draw!: ReturnType<typeof court>
    create() {
      const texture = this.textures.createCanvas('court', 960, 1080)!
      this.draw = court(texture.canvas)
      this.add.image(0, 0, 'court').setOrigin(0)
      this.draw(frame)
    }
    update(_time: number, delta: number) {
      if (dialog.open) return
      const previous = frame
      const command = input.read()
      frame = step({ ...command, Dt: delta / 1000 })
      if (frame.Phase === 'ready' && previous.Phase !== 'ready') input.reset()
      if (autoHit !== command.AutoHit || frame.CanSmash !== previous.CanSmash || frame.Message !== previous.Message || previous.Phase !== frame.Phase) scoreboard(frame, command.AutoHit)
      autoHit = command.AutoHit
      this.draw(frame)
      if (frame.Phase === 'over') {
        pause()
        if (frame.Ranked) void store.save(frame.Career).catch(() => {
          store.available = false
          if (dialog.open) dialog.querySelector('article')!.append('Save failed. Progress lasts this session.')
        })
      }
    }
  }
  new Phaser.Game({
    type: Phaser.CANVAS, canvas, parent: canvas.parentElement!, width: 960, height: 1080,
    scene: Park, banner: false, audio: { noAudio: true }, input: { mouse: false, touch: false, keyboard: false }
  })
}
