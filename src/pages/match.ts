import { courtWidth, courtHeight } from '../components/projection'
import Phaser from 'phaser'
import { controls } from '../components/controls'
import { court } from '../components/court'
import { scoreboard } from '../components/scoreboard'
import { showCareer } from './career'
import { mainMenu } from './home'
import { loadEngine } from '../game/engine'
import { openProfiles, type Profile } from '../game/storage'
import { playerPicker } from '../components/profiles'
import { courtAudio } from '../game/audio'

export async function play() {
  const [step, store] = await Promise.all([loadEngine(), openProfiles()])
  const canvas = document.querySelector('canvas')!
  const audio = courtAudio(document.querySelector<HTMLInputElement>('#sound')!)
  const dialog = document.querySelector('dialog')!
  let player: Profile
  // Touch screens have no WASD, so the game has to do the footwork there.
  if (matchMedia('(pointer: coarse)').matches) document.querySelector<HTMLInputElement>('#assist')!.checked = true
  let frame = step({ Start: true })

  const input = controls(canvas, dialog, pause, () => frame.Target)
  let autoHit = input.read().AutoHit
  function pause() {
    input.reset()
    showCareer(dialog, frame, store.available)
  }
  function start(mode: number, practice: boolean) {
    audio.enable()
    input.reset()
    frame = step({ Start: true, Career: player.career, Mode: mode, Practice: practice })
    scoreboard(frame, autoHit)
  }
  document.querySelector<HTMLButtonElement>('#pause')!.onclick = pause
  // Career lives on the main menu; the match stays paused behind it.
  document.querySelector<HTMLButtonElement>('#career')!.onclick = () => {
    input.reset()
    menu.show(frame.Phase !== 'over')
  }
  dialog.querySelector('article')!.onclick = e => {
    if (!(e.target instanceof HTMLButtonElement)) return
    const mode = Number(e.target.dataset.mode)
    start(mode % 2, mode >= 2)
    dialog.close()
  }
  dialog.querySelector<HTMLButtonElement>('#close')!.onclick = () => dialog.close()
  dialog.querySelector<HTMLButtonElement>('#homeButton')!.onclick = () => {
    dialog.close()
    menu.show(frame.Phase !== 'over')
  }
  dialog.onclose = () => { if (!menu.visible && frame.Phase === 'over') start(frame.Mode, !frame.Ranked) }
  window.addEventListener('blur', () => { if (!menu.visible && !dialog.open && frame.Phase === 'live') pause() })

  class Park extends Phaser.Scene {
    private draw!: ReturnType<typeof court>
    create() {
      const texture = this.textures.createCanvas('court', courtWidth, courtHeight)!
      this.draw = court(texture.canvas)
      this.add.image(0, 0, 'court').setOrigin(0)
      this.draw(frame)
    }
    update(_time: number, delta: number) {
      if (menu.visible || dialog.open) return
      const previous = frame
      const command = input.read(delta / 1000)
      frame = step({ ...command, Dt: delta / 1000 })
      if (frame.Sounds) audio.play(frame.Sounds)
      input.afterStep(previous, frame)
      if (frame.Phase === 'ready' && previous.Phase !== 'ready') input.reset()
      if (autoHit !== command.AutoHit || frame.CanSmash !== previous.CanSmash || frame.Message !== previous.Message || previous.Phase !== frame.Phase) scoreboard(frame, command.AutoHit)
      autoHit = command.AutoHit
      this.draw(frame)
      if (frame.Phase === 'over') {
        pause()
        if (frame.Ranked) void store.save(player, frame.Career).catch(() => {
          store.available = false
          if (dialog.open) dialog.querySelector('article')!.append('Save failed. Progress lasts this session.')
        })
      }
    }
  }
  let game: Phaser.Game | undefined
  const menu = mainMenu(() => player?.career, (mode, practice) => {
    start(mode, practice)
    game ??= new Phaser.Game({
      type: Phaser.CANVAS, canvas, parent: canvas.parentElement!, width: courtWidth, height: courtHeight,
      scene: Park, banner: false, audio: { noAudio: true }, input: { mouse: false, touch: false, keyboard: false }
    })
  }, () => {
    frame = step({ Start: true, Career: player.career, ResetRatings: true })
    void store.save(player, frame.Career).catch(() => {
      store.available = false
      alert('The reset only applies to this session. Browser storage failed.')
    })
  })
  playerPicker(store, selected => {
    if (!menu.changePlayer()) return false
    player = selected
    menu.record()
    return true
  })
}
