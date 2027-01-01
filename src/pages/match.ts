import { courtWidth, courtHeight, unproject } from '../components/projection'
import Phaser from 'phaser'
import { controls } from '../components/controls'
import { court } from '../components/court'
import { chooseGraphics } from '../components/graphics'
import { court3d } from '../components/three/court'
import { scoreboard } from '../components/scoreboard'
import { showCareer } from './career'
import { storyBook, showComic } from './story'
import { mainMenu } from './home'
import { loadEngine } from '../game/engine'
import { openProfiles, type Profile } from '../game/storage'
import { playerPicker } from '../components/profiles'
import { hostedProfiles } from '../game/hosted'
import { courtAudio } from '../game/audio'

export async function play() {
  const [step, store] = await Promise.all([loadEngine(), location.protocol === 'file:' ? openProfiles() : hostedProfiles()])
  const canvas = document.querySelector('canvas')!
  const audio = courtAudio(document.querySelector<HTMLInputElement>('#sound')!)
  const dialog = document.querySelector('dialog')!
  let player: Profile
  const comic = document.querySelector<HTMLDialogElement>('#comic')!
  let frame = step({ Start: true })

  let graphics: ReturnType<typeof chooseGraphics> | undefined
  const toggle = document.querySelector<HTMLInputElement>('#graphics3d')!
  const graphicsStatus = document.getElementById('graphicsStatus')!
  const input = controls(canvas, dialog, pause, () => frame.Target, (x,y) => graphics ? graphics.aim(x,y) : unproject(x,y))
  toggle.onchange = () => { graphics?.select(toggle.checked); graphics?.draw(frame) }
  let autoHit = input.read().AutoHit
  async function persist(result?: typeof frame, choice?: string) {
    const target = player
    const panel = choice ? document.querySelector<HTMLDialogElement>('#storyBook')! : result ? dialog : document.getElementById('setup')!
    const status = document.createElement('p')
    status.setAttribute('role', 'status')
    status.textContent = 'Saving…'
    panel.prepend(status)
    panel.inert = true
    panel.oncancel = e => e.preventDefault()
    try {
      for (;;) {
        try {
          await store.save(target, frame.Career, result, choice)
          if (result) result.Career = target.career
          break
        } catch (error) {
          if (!confirm(String(error) + '\nRetry saving? Cancel to reload the last saved profile.')) {
            location.reload()
            return
          }
        }
      }
    } finally {
      panel.oncancel = null
      panel.inert = false
      status.remove()
    }
  }
  function pause() {
    input.reset()
    showCareer(dialog, frame, store.available)
  }
  function start(mode: number, practice: boolean, story = false) {
    audio.enable()
    input.reset()
    frame = step({ Start: true, Career: player.career, Mode: mode, Practice: practice, Story: story ? player.story : undefined })
    input.footwork(player, !!frame.Story)
    scoreboard(frame, autoHit)
  }
  document.querySelector<HTMLButtonElement>('#pause')!.onclick = pause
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
  dialog.onclose = () => {
    if (menu.visible || frame.Phase !== 'over') return
    if (frame.Story) {
      menu.show(false)
      showStory()
    } else start(frame.Mode, !frame.Ranked)
  }
  window.addEventListener('blur', () => { if (!menu.visible && !dialog.open && (frame.Phase === 'live' || frame.Released)) pause() })

  class Park extends Phaser.Scene {
    create() {
      // The 2D texture and cached court background are allocated only when
      // actually drawing 2D. Removing the Phaser texture also resets its pooled
      // canvas backing store; the original input surface remains in place.
      let draw2d: ReturnType<typeof court> | undefined
      let courtImage: Phaser.GameObjects.Image | undefined
      const release2d=()=>{
        draw2d?.dispose();draw2d=undefined
        courtImage?.destroy();courtImage=undefined
        if(this.textures.exists('court'))this.textures.remove('court')
      }
      const fallback=(state: typeof frame)=>{
        if(!draw2d){
          const texture=this.textures.createCanvas('court',courtWidth,courtHeight)!
          draw2d=court(texture.canvas)
          courtImage=this.add.image(0,0,'court').setOrigin(0)
        }
        draw2d(state)
      }
      graphics = chooseGraphics(fallback, () => court3d(canvas), mode => {
        if(mode==='3d')release2d()
        canvas.parentElement!.dataset.renderer = mode === '3d' ? '3d' : '2d'
        toggle.checked = mode === '3d'
        toggle.disabled = mode === 'unavailable'
        graphicsStatus.textContent = mode === 'unavailable' ? '3D unavailable · using 2D' : ''
      })
      graphics.select(toggle.checked)
      graphics.draw(frame)
      this.events.once('shutdown', () => { graphics?.dispose(); graphics = undefined;release2d() })
    }
    update(_time: number, delta: number) {
      if (menu.visible || dialog.open || comic.open || frame.Phase === 'over') return
      const previous = frame
      const command = input.read(delta / 1000)
      frame = step({ ...command, Dt: delta / 1000 })
      if (frame.Sounds) audio.play(frame.Sounds)
      input.afterStep(previous, frame)
      if (frame.Phase === 'ready' && previous.Phase !== 'ready') input.reset()
      if (autoHit !== command.AutoHit || frame.CanSmash !== previous.CanSmash || frame.Message !== previous.Message || previous.ServeReady !== frame.ServeReady || previous.Released !== frame.Released || previous.DropServe !== frame.DropServe || previous.Phase !== frame.Phase) scoreboard(frame, command.AutoHit)
      autoHit = command.AutoHit
      graphics?.draw(frame, delta / 1000)
      if (frame.Story && frame.Phase === 'between' && previous.Phase !== 'between' &&
          frame.Score[0] + frame.Score[1] === 5 && previous.Score[0] + previous.Score[1] < 5) {
        input.reset()
        showComic(comic, frame.Story.Chapter)
      }
      if (frame.Phase === 'over') {
        pause()
        if (frame.Ranked || frame.Story) void persist(frame)
      }
    }
  }
  let game: Phaser.Game | undefined
  const menu = mainMenu(() => player?.career, (mode, practice, story) => {
    start(mode, practice, story)
    game ??= new Phaser.Game({
      type: Phaser.CANVAS, canvas, parent: canvas.parentElement!, width: courtWidth, height: courtHeight,
      scene: Park, banner: false, audio: { noAudio: true }, input: { mouse: false, touch: false, keyboard: false }
    })
  }, () => {
    frame = step({ Start: true, Career: player.career, ResetRatings: true })
    void persist().then(menu.record)
  })
  const showStory = storyBook(() => player.story!, action => persist(undefined, action), menu.playStory)
  playerPicker(store, selected => {
    if (!menu.changePlayer()) return false
    player = selected
    input.footwork(player)
    document.getElementById('story')!.hidden = !player.story
    menu.record()
    return true
  })
}
