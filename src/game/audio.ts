import { makeEffects, type EffectName } from './effects.ts'

export function courtAudio(toggle: HTMLInputElement) {
  let context: AudioContext | undefined
  const buffers = new Map<string, AudioBuffer>()

  function unavailable() {
    toggle.checked = false
    toggle.disabled = true
    toggle.title = 'Audio unavailable in this browser'
  }

  // Start from a match or checkbox gesture so autoplay restrictions are respected.
  function enable() {
    if (!toggle.checked) return
    try {
      if (!context) {
        context = new AudioContext()
        for (const [key, samples] of Object.entries(makeEffects(context.sampleRate))) {
          const buffer = context.createBuffer(1, samples.length, context.sampleRate)
          buffer.getChannelData(0).set(samples)
          buffers.set(key, buffer)
        }
      }
      if (context.state !== 'running') void context.resume().catch(unavailable)
    } catch {
      unavailable()
    }
  }

  toggle.onchange = enable
  return {
    enable,
    play(events: EffectName[]) {
      if (!toggle.checked || context?.state !== 'running') return
      for (const key of events) {
        const source = context.createBufferSource()
        source.buffer = buffers.get(key)!
        source.connect(context.destination)
        source.start()
      }
    }
  }
}
