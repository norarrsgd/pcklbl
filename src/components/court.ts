import type { Frame, Player } from '../game/engine'
export function court(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!, ink = '#17383a', white = '#fffce6', lime = '#e2ff44'
  const X = (x: number) => 480 + x * 26, Y = (y: number) => 540 + y * 18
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
    rect(220, 144, 520, 792, '#265f97')
    rect(477, 144, 6, 792, white)
    rect(220, 414, 520, 252, '#48b9b0')
    for (const y of [144, 414, 666, 936]) rect(217, y - 3, 526, 6, white)
    for (const x of [217, 737]) rect(x, 141, 6, 798, white)
    label('P C K L B L', 480, 1016, '#ffffff66', 32)
    park.getContext('2d')!.drawImage(canvas, 0, 0)
  }
  function net() {
    rect(194, 540, 572, 14, '#12353844')
    rect(194, 496, 572, 44, '#10344044')
    for (let x = 194; x < 766; x += 9)rect(x, 496, 2, 44, '#17383a99')
    for (let y = 496; y <= 540; y += 8)rect(194, y, 572, 2, '#17383a99')
    rect(194, 492, 572, 7, white)
    for (let x of [188, 760]) rect(x, 485, 12, 56, ink)
  }
  function person(p: Player, ball: Frame["Ball"]) {
    const x = X(p.X), y = Y(p.Y), c = ['#ff633b', '#ffb24b', '#8972ff', '#e789e1'][p.I]
    const d = p.Sign, hand = ball.X >= p.X ? 1 : -1
    oval(x + 10, y, 34, 10, '#10233666')
    if (!p.I) oval(x, y + 16, 6, 4, lime)
    for (const side of [-1, 1]) {
      line(x + side * 10, y - 21, x + side * 15, y - 6, ink, 9)
      oval(x + side * 15, y - 4, 10, 5, white)
    }
    oval(x, y - 30, 23, 26, ink); oval(x, y - 34, 22, 19, c)
    const py = y - 30 - d * (p.Swing > 0 ? 34 : 8), px = x + hand * 37
    line(x + hand * 15, y - 34, px, py, '#f8b678', 11)
    line(px, py, px + hand * 11, py - d * 13, ink, 7)
    oval(px + hand * 11, py - d * 13, 13, 16, white)
    oval(px + hand * 11, py - d * 13, 10, 13, ink)
    oval(x, y - 54, 19, 18, '#f3ac6d')
    oval(x, y - 61, 21, 15, ink)
    oval(x, y - 62 - d * 6, 22, 9, c)
    if (d === 1) oval(x, y - 53, 17, 9, ink)
  }
  background()
  return function draw(m: Frame) {
    const { Players: players, Ball: ball, Phase: phase } = m
    ctx.drawImage(park, 0, 0)
    if (phase === 'ready') {
      rect(m.Side > 0 ? 223 : 483, 147 + (m.Team ? 522 : 0), 254, 264, '#dcff5538')
    }
    if (phase === 'live' && ball.Last >= 2 && ball.Chaser === 0) {
      const p = players[0]
      const legal = ball.Bounced || (ball.Shots > 2 && p.Clear)
      const close = Math.hypot(p.X - ball.X, p.Y - ball.Y) < 5.5 && ball.Z < 7
      ctx.beginPath()
      ctx.ellipse(X(p.X), Y(p.Y), 44, 19, 0, 0, Math.PI * 2)
      ctx.lineWidth = 6
      ctx.strokeStyle = legal && close ? lime : white
      ctx.stroke()
      if (!ball.Bounced) {
        oval(X(ball.Tx), Y(ball.Ty), 12, 7, '#ffffffaa')
      }
    }
    if ((phase === "ready" && m.Server === 0) || (phase === "live" && ball.Last >= 2)) {
      const a = m.Target, x = X(a.X), y = Y(a.Y)
      oval(x, y, 23, 15, '#fff8'); oval(x, y, 17, 10, '#225f96'); oval(x, y, 6, 4, lime)
    }
    players.forEach(p => { if (p.Team) person(p, ball) })
    net()
    players.forEach(p => { if (!p.Team) person(p, ball) })
    const x = X(ball.X), y = Y(ball.Y)
    oval(x, y, 13, 6, '#10233677')
    oval(x, y - 17 * ball.Z, 14, 14, ink); oval(x, y - 17 * ball.Z, 11, 11, lime)
    oval(x - 4, y - 17 * ball.Z - 4, 3, 3, white)
  }
}
