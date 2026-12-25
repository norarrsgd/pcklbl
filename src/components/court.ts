import type { Frame, Player } from '../game/engine'
import { netY, project } from './projection.ts'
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
  park.width = 960; park.height = 1080
  function background() {
    rect(0, 0, 960, 1080, '#62b596')
    for (let x = 0; x < 960; x += 120)rect(x, 0, 60, 1080, '#ffffff08')
    rect(82, 38, 796, 1004, '#358578')
    rect(82, 38, 796, 10, '#185355')
    rect(82, 48, 796, 36, '#1f635f')
    for (let x = 84; x < 878; x += 13)line(x, 48, x, 83, '#317670', 3)
    for (let x = 82; x <= 878; x += 99)rect(x, 28, 7, 56, ink)
    rect(80, 28, 800, 5, ink)
    for (const x of [30, 930]) {
      for (const y of [45, 155, 350, 720, 885, 1030]) {
        oval(x + 23, y + 28, 68, 67, '#1d605d66')
        oval(x, y, 61, 67, '#165a4e')
        oval(x - 4, y - 11, 57, 55, '#237753')
        oval(x - 17, y - 28, 38, 32, '#52a957')
        oval(x + 25, y - 9, 24, 28, '#409957')
      }
      for (let k = 0; k < 3; k++)rect(x + (x === 30 ? 79 : -112) + k * 12, 443, 10, 158, '#f3c183')
      for (let y of [445, 589]) rect(x + (x === 30 ? 76 : -115), y, 40, 6, ink)
    }
    zone(-10, -22, 10, 22, '#265f97')
    zone(-.11, -22, .11, 22, white)
    zone(-10, -7, 10, 7, '#48b9b0')
    for (const y of [-22, -7, 7, 22]) zone(-10, y - .15, 10, y + .15, white)
    for (const x of [-10, 10]) zone(x - .11, -22.15, x + .11, 22.15, white)
    label('P C K L B L', 480, 1016, '#ffffff66', 32)
    park.getContext('2d')!.drawImage(canvas, 0, 0)
  }
  function net() {
    const left = project(-11, 0).x, right = project(11, 0).x
    rect(left, netY, right - left, 14, '#12353844')
    rect(left, netY - 48, right - left, 48, '#10344044')
    for (let x = left; x < right; x += 9) rect(x, netY - 48, 2, 48, '#17383a99')
    for (let y = netY - 48; y <= netY; y += 8) rect(left, y, right - left, 2, '#17383a99')
    rect(left, netY - 51, right - left, 6, white)
    for (const x of [left, right]) rect(x - 6, netY - 55, 12, 56, ink)
  }
  function person(p: Player, ball: Frame["Ball"]) {
    const { x, y, scale } = project(p.X, p.Y)
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    ctx.translate(-x, -y)
    const c = ['#ff633b', '#ffb24b', '#8972ff', '#e789e1'][p.I]
    const d = p.Sign, hand = ball.X >= p.X ? 1 : -1
    oval(x + 10, y, 34, 10, '#10233666')
    if (!p.I) oval(x, y + 16, 6, 4, lime)
    for (const side of [-1, 1]) {
      line(x + side * 10, y - 21, x + side * 15, y - 6, ink, 9)
      oval(x + side * 15, y - 4, 10, 5, white)
    }
    oval(x, y - 30, 23, 26, ink); oval(x, y - 34, 22, 19, c)
    const overhead = ball.Smash && ball.Last === p.I && p.Swing > 0
    const py = overhead ? y - 95 : y - 30 - d * (p.Swing > 0 ? 34 : 8), px = x + hand * 37
    line(x + hand * 15, y - 34, px, py, '#f8b678', 11)
    line(px, py, px + hand * 11, py - (overhead ? 13 : d * 13), ink, 7)
    oval(px + hand * 11, py - (overhead ? 13 : d * 13), 13, 16, white)
    oval(px + hand * 11, py - (overhead ? 13 : d * 13), 10, 13, ink)
    oval(x, y - 54, 19, 18, '#f3ac6d')
    oval(x, y - 61, 21, 15, ink)
    oval(x, y - 62 - d * 6, 22, 9, c)
    if (d === 1) oval(x, y - 53, 17, 9, ink)
    ctx.restore()
  }
  background()
  return function draw(m: Frame) {
    const { Players: players, Ball: ball, Phase: phase } = m
    ctx.drawImage(park, 0, 0)
    if (phase === 'ready') {
      const left = m.Side > 0 ? -10 : 0
      zone(left, m.Team ? 7 : -22, left + 10, m.Team ? 22 : -7, '#dcff5538')
    }
    if (phase === 'live' && ball.Last >= 2 && (ball.Chaser === 0 || m.CanSmash)) {
      const p = players[0]
      const legal = ball.Bounced || (ball.Shots > 2 && p.Clear)
      const close = Math.hypot(p.X - ball.X, p.Y - ball.Y) < 5.5 && ball.Z < 7
      ctx.beginPath()
      const { x, y, scale } = project(p.X, p.Y)
      ctx.ellipse(x, y, 44 * scale, 19 * scale, 0, 0, Math.PI * 2)
      ctx.lineWidth = 6
      ctx.strokeStyle = m.CanSmash || legal && close ? lime : white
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
    players.forEach(p => { if (p.Team) person(p, ball) })
    net()
    players.forEach(p => { if (!p.Team) person(p, ball) })
    const { x, y, scale } = project(ball.X, ball.Y)
    const height = y - 17 * ball.Z * scale
    oval(x, y, 13 * scale, 6 * scale, '#10233677')
    oval(x, height, 14 * scale, 14 * scale, ink); oval(x, height, 11 * scale, 11 * scale, lime)
    oval(x - 4 * scale, height - 4 * scale, 3 * scale, 3 * scale, white)
  }
}
