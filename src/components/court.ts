import { athletes, type Mood } from './athlete.ts'
import type { Frame } from '../game/engine'
import { cameraY, courtWidth, courtHeight, netY, project } from './projection.ts'
export function court(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!, ink = '#17383a', white = '#fffce6', lime = '#e2ff44'
  function zone(left: number, far: number, right: number, near: number, color: string) {
    ctx.beginPath()
    for (const p of [project(left, far), project(right, far), project(right, near), project(left, near)]) {
      ctx.lineTo(p.x, p.y)
    }
    ctx.closePath()
    ctx.fillStyle = color
    ctx.fill()
  }
  function rect(x: number, y: number, w: number, h: number, c: string) { ctx.fillStyle = c; ctx.fillRect(x, y, w, h) }
  function oval(x: number, y: number, w: number, h: number, c: string) {
    ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2); ctx.fill()
  }
  function line(x: number, y: number, u: number, v: number, c: string, w: number) {
    ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(u, v); ctx.stroke()
  }
  function label(s: string, x: number, y: number, c: string, size: number) {
    ctx.fillStyle = c; ctx.textAlign = 'center'; ctx.font = '900 italic ' + size + 'px Arial'; ctx.fillText(s, x, y)
  }
  const park = document.createElement('canvas')
  park.width = courtWidth; park.height = courtHeight
  function background() {
    const center = courtWidth / 2
    // Continuous hardcourt runoff keeps both paths around the posts visible.
    rect(0, 0, courtWidth, courtHeight, '#267b78')
    rect(0, 0, courtWidth, 88, '#195157')
    for (let x = 0; x < courtWidth; x += 14) {
      line(x, 20, x, 86, '#31706a', 2)
    }
    for (let x = 20; x < courtWidth; x += 124) rect(x, 12, 6, 76, ink)
    rect(0, 14, courtWidth, 6, '#102f33')
    rect(0, 86, courtWidth, 4, '#143f48')
    zone(-24, -37, 24, -34, '#123c4233')
    zone(-10, -22, 10, 22, '#265f97')
    zone(-.11, -22, .11, 22, white)
    zone(-10, -7, 10, 7, '#48b9b0')
    for (const y of [-22, -7, 7, 22]) zone(-10, y - .15, 10, y + .15, white)
    for (const x of [-10, 10]) zone(x - .11, -22.15, x + .11, 22.15, white)
    const sun = ctx.createLinearGradient(200, 0, 1010, 1080)
    sun.addColorStop(0, '#fff7b32e')
    sun.addColorStop(.55, '#ffedc000')
    sun.addColorStop(1, '#082e533d')
    ctx.fillStyle = sun
    ctx.fillRect(0, 0, courtWidth, courtHeight)
    let seed = 271
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647
    for (let i = 0; i < 19000; i++) {
      rect(random() * courtWidth, random() * courtHeight, 2, 1, i % 2 ? '#ffffff11' : '#11253212')
    }
    label('P C K L B L', center, 1016, '#ffffff66', 32)
    park.getContext('2d')!.drawImage(canvas, 0, 0)
  }
  function net() {
    const left = project(-11, 0).x, right = project(11, 0).x
    ctx.beginPath()
    ctx.moveTo(left, netY)
    ctx.lineTo(right, netY)
    ctx.lineTo(right + 27, netY + 15)
    ctx.lineTo(left + 27, netY + 15)
    ctx.fillStyle = '#12353844'
    ctx.fill()
    rect(left, netY - 48, right - left, 48, '#10344044')
    for (let x = left; x < right; x += 9) rect(x + ripple(x), netY - 48, 2, 48, '#17383a99')
    for (let y = netY - 48; y <= netY; y += 8) rect(left, y, right - left, 2, '#17383a99')
    ctx.beginPath()
    ctx.moveTo(left, netY - 51)
    ctx.quadraticCurveTo(courtWidth / 2, netY - 44, right, netY - 51)
    ctx.strokeStyle = white
    ctx.lineWidth = 6
    ctx.stroke()
    for (const x of [left, right]) {
      oval(x, netY, 11, 4, '#133344')
      rect(x - 6, netY - 55, 12, 56, ink)
      rect(x - 4, netY - 54, 3, 52, '#48747a')
      oval(x, netY - 55, 6, 3, '#82a2a4')
    }
  }
  const person = athletes(ctx)
  // Short-lived feedback for contacts, keyed off the sounds the engine reports.
  let effects: { kind: 'hit' | 'smash' | 'bounce'; x: number; y: number; scale: number; born: number }[] = []
  let trail: { x: number; y: number; scale: number }[] = []
  let shake = { x: 0, born: -1e9 }, now = 0
  const ripple = (x: number) => {
    const age = (now - shake.born) / 450
    return age < 1 ? Math.sin(age * 30) * 5 * (1 - age) * Math.max(0, 1 - Math.abs(x - shake.x) / 160) : 0
  }
  function burst() {
    effects = effects.filter(e => now - e.born < (e.kind === 'bounce' ? 380 : 220))
    for (const e of effects) {
      const age = (now - e.born) / (e.kind === 'bounce' ? 380 : 220)
      const alpha = Math.round(255 * (1 - age)).toString(16).padStart(2, '0')
      if (e.kind === 'bounce') {
        ctx.beginPath()
        ctx.ellipse(e.x, e.y, (10 + 30 * age) * e.scale, (5 + 13 * age) * e.scale, 0, 0, Math.PI * 2)
        ctx.lineWidth = 3
        ctx.strokeStyle = white + alpha
        ctx.stroke()
        continue
      }
      const size = (e.kind === 'smash' ? 56 : 28) * e.scale
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4 + .2, inner = size * (.35 + age * .6), outer = size * (.75 + age * .7)
        line(e.x + Math.cos(angle) * inner, e.y + Math.sin(angle) * inner,
          e.x + Math.cos(angle) * outer, e.y + Math.sin(angle) * outer, (i % 2 ? white : lime) + alpha, 5 * e.scale * (1 - age) + 1)
      }
      oval(e.x, e.y, size * .4 * (1 - age), size * .4 * (1 - age), white + alpha)
    }
  }
  function banner(m: Frame) {
    const parts = m.Message.split(' · ')
    const yours = m.Message.endsWith('Your rally')
    rect(courtWidth / 2 - 360, 500, 720, 120, '#102f33e6')
    rect(courtWidth / 2 - 360, 500, 720, 8, yours ? lime : '#ff633b')
    label(parts[0].toUpperCase(), courtWidth / 2, 562, white, Math.min(46, 1020 / parts[0].length))
    label(parts.slice(1).join(' · '), courtWidth / 2, 600, yours ? lime : '#ffb59f', 26)
  }
  function ballAt(x: number, y: number, scale: number) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    oval(0, 0, 14, 14, ink)
    oval(0, 0, 12, 12, '#a4bf1e')
    oval(-1, -2, 10.5, 10, lime)
    oval(-5, -6, 3, 2, white)
    for (const [u, v] of [[-6, 2], [1, -2], [7, 2], [0, 7]]) oval(u, v, 1.6, 1.8, '#617f21')
    ctx.restore()
  }
  background()
  return function draw(m: Frame) {
    now = performance.now()
    const { Players: players, Ball: ball, Phase: phase } = m
    ctx.drawImage(park, 0, 0)
    if (phase === 'ready') {
      if (m.Server === 0) {
        zone(m.Side > 0 ? 0 : -10, 22, m.Side > 0 ? 10 : 0, 26, '#dcff552b')
        for (const shoe of players[0].Feet) {
          const pt = project(shoe.X, shoe.Y)
          const legal = shoe.Y > 22.4 && shoe.X * m.Side >= .18 && shoe.X * m.Side <= 9.82
          oval(pt.x, pt.y, 17 * pt.scale, 8 * pt.scale, legal ? lime : '#ff633b')
        }
      }
      const left = m.Side > 0 ? -10 : 0
      zone(left, m.Team ? 7 : -22, left + 10, m.Team ? 22 : -7, '#dcff5538')
    }
    if (phase === 'live' && ball.Last >= 2 && (ball.Chaser === 0 || m.CanHit || m.CanSmash)) {
      // The ring is the paddle's real reach; lime means a swing now connects.
      const p = players[0], ready = m.CanHit || m.CanSmash
      const { x, y, scale } = project(p.X, p.Y)
      ctx.beginPath()
      ctx.ellipse(x, y, 3.35 * 34 * scale, 3.35 * 14.8 * scale * scale, 0, 0, Math.PI * 2)
      ctx.fillStyle = ready ? '#e2ff4433' : '#ffffff14'
      ctx.fill()
      ctx.lineWidth = ready ? 6 : 3
      ctx.strokeStyle = ready ? lime : '#fffce699'
      ctx.stroke()
      if (!ball.Bounced) {
        const bounce = project(ball.Tx, ball.Ty)
        oval(bounce.x, bounce.y, 12 * bounce.scale, 7 * bounce.scale, '#ffffffaa')
      }
    }
    if ((phase === "ready" && m.Server === 0) || (phase === "live" && ball.Last >= 2)) {
      const { x, y, scale } = project(m.Target.X, m.Target.Y)
      oval(x, y, 23 * scale, 15 * scale, '#fff8'); oval(x, y, 17 * scale, 10 * scale, '#225f96'); oval(x, y, 6 * scale, 4 * scale, lime)
    }
    const over = phase === 'between' || phase === 'over'
    const winner = over ? (m.Message.endsWith('Your rally') ? 0 : 1) : -1
    const mood = (team: number): Mood => winner < 0 ? '' : team === winner ? 'win' : 'lose'
    // Before a serve the ball rests in the server's free (left) hand.
    const server = players.find(p => p.I === m.Server)
    const held = phase === 'ready' && !m.Released && server ? -1.15 * server.Sign : 0
    // A missed smash can travel behind the camera before its second bounce.
    const visible = ball.Y < cameraY
    const ground = visible ? project(ball.X + held, ball.Y) : { x: 0, y: 0, scale: 0 }
    const air = { x: ground.x, y: ground.y - 17 * ball.Z * ground.scale, scale: ground.scale }
    for (const sound of m.Sounds ?? []) {
      if (!visible) break
      if (sound === 'bounce') effects.push({ kind: 'bounce', ...ground, born: now })
      else if (sound === 'net') shake = { x: ground.x, born: now }
      else effects.push({ kind: sound === 'smash' ? 'smash' : 'hit', ...air, born: now })
    }
    trail = phase === 'live' && visible ? [...trail.slice(-6), air] : []
    if (m.ServeReady && phase === 'ready' && m.Server === 0) oval(air.x, air.y, 21 * air.scale, 21 * air.scale, lime)
    if (visible) oval(ground.x, ground.y, 13 * ground.scale, 6 * ground.scale, '#10233677')

    // Draw from the far fence to the camera so the net and bodies hide what is behind them.
    const scene = players.map(p => ({ depth: p.Y, draw: () => person(p, ball, phase === 'live', m.Press, mood(p.Team), p.I === 0 && m.Story?.Kit) }))
    scene.push({ depth: 0, draw: net })
    if (visible) scene.push({ depth: ball.Y, draw: () => {
      trail.forEach((t, i) => oval(t.x, t.y, 10 * t.scale * i / trail.length, 10 * t.scale * i / trail.length, ball.Smash ? '#ff9a3c66' : '#e2ff4433'))
      ballAt(air.x, air.y, air.scale)
    } })
    scene.sort((a, b) => a.depth - b.depth).forEach(item => item.draw())
    burst()
    if (over) banner(m)
  }
}
