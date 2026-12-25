import type { Frame, Player } from '../game/engine'
import { project } from './projection.ts'

const kits = [
  ['#ffab64', '#ff5735', '#ad2642', '#ffbf89', '#b15b3e', '#342331'],
  ['#ffe997', '#ffb437', '#c05a21', '#ce815a', '#79412e', '#251e29'],
  ['#bfb5ff', '#8162f1', '#433494', '#f7b67f', '#a85a39', '#492b29'],
  ['#ffbfdc', '#e060bb', '#902f75', '#b96c49', '#673529', '#241d2b']
]
const navy = '#11233a', white = '#fffef5'
const paths = new Map<string, Path2D>()

export function athletes(ctx: CanvasRenderingContext2D) {
  const motion = new Map<number, { X: number; Y: number; phase: number; side: number }>()

  function shape(path: string, color: string | CanvasGradient, edge = '') {
    let outline = paths.get(path)
    if (!outline) {
      outline = new Path2D(path)
      paths.set(path, outline)
    }
    ctx.fillStyle = color
    ctx.fill(outline)
    if (edge) {
      ctx.strokeStyle = edge
      ctx.lineWidth = 1.6
      ctx.stroke(outline)
    }
  }
  function stripe(x: number, y: number, u: number, v: number, width: number, color: string) {
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(u, v)
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke()
  }
  function shade(light: string, base: string, dark: string) {
    const gradient = ctx.createLinearGradient(-18, -25, 18, 0)
    gradient.addColorStop(0, light)
    gradient.addColorStop(.45, base)
    gradient.addColorStop(1, dark)
    return gradient
  }
  return function drawPlayer(p: Player, ball: Frame['Ball']) {
    const { x, y, scale } = project(p.X, p.Y)
    const [light, color, dark, skin, shadow, hair] = kits[p.I]
    const last = motion.get(p.I)
    const dx = p.X - (last?.X ?? p.X), dy = p.Y - (last?.Y ?? p.Y)
    const travel = Math.hypot(dx, dy)
    const running = travel > .001 && travel < 2
    const phase = running ? (last?.phase ?? 0) + travel * .94 : 0
    const stride = Math.sin(phase)
    const swing = Math.min(1, p.Swing * 4)
    const smash = ball.Smash && ball.Last === p.I
    const side = swing && last ? last.side : (ball.X >= p.X ? 1 : -1)
    motion.set(p.I, { X: p.X, Y: p.Y, phase, side })

    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.fillStyle = '#081c395c'
    ctx.beginPath()
    ctx.ellipse(9, 0, 36, 10, -.07, 0, Math.PI * 2)
    ctx.fill()
    if (!p.I) shape('M-9 17 L0 10 L9 17 L0 15Z', '#e4ff53', navy)
    const lift = Math.abs(stride) * 4 + (smash ? swing * 9 : 0)
    ctx.translate(0, -lift)

    for (const leg of [-1, 1]) {
      const step = stride * leg
      const knee = leg * 17 + step * 6
      const ankle = leg * 19 + step * 11
      const sole = -5 - Math.max(0, step) * 13 + (smash ? 0 : lift)
      stripe(leg * 9, -41, knee, -24, 13, shadow)
      stripe(knee, -24, ankle, sole, 10, shadow)
      stripe(knee - 2, -24, ankle - 2, sole, 5, skin)
      stripe(ankle, sole - 10, ankle, sole, 10, '#dce6ef')
      stripe(ankle - 4, sole - 9, ankle + 4, sole - 9, 2, color)
      ctx.save()
      ctx.translate(ankle, sole)
      ctx.scale(leg, 1)
      shape('M-6 -3 Q-3 -9 6 -6 L14 -2 Q19 3 12 5 L-5 5Z', white, navy)
      shape('M-5 1 L5 -3 L1 1 L12 2 L-5 4Z', '#7796ac')
      ctx.restore()
    }
    ctx.translate(running ? dx / travel * 4 : 0, 0)
    ctx.rotate(side * swing * .16)
    shape('M-17 -54 Q0 -58 17 -54 L23 -32 L5 -29 L0 -39 L-5 -29 L-23 -32Z', shade('#486080','#273755',navy), navy)
    shape('M-17 -49 L-21 -34 L-17 -33 L-12 -48Z', white)

    for (const arm of [-1, 1]) {
      const bat = arm === side
      const rise = bat ? (smash ? 55 : p.Sign * 22) * swing : -swing * 7
      const elbow = arm * (25 + swing * 4)
      const handX = arm * (bat ? 35 + swing * 8 : 30 + stride * 4)
      const handY = -53 - rise + (bat ? 0 : stride * 7)
      stripe(arm * 15, -70, elbow, -50 - rise * .48, 11, shadow)
      stripe(elbow, -50 - rise * .48, handX, handY, 10, shadow)
      stripe(elbow - 2, -52 - rise * .48, handX - 2, handY - 2, 6, skin)
      if (bat) {
        ctx.save()
        ctx.translate(handX, handY)
        ctx.rotate(arm * (.52 + (smash ? -.72 : .85) * swing))
        stripe(0, 4, 0, -20, 6, navy)
        shape('M-3 -10 Q-13 -14 -13 -22 L-12 -36 Q-11 -43 0 -43 Q11 -43 12 -36 L13 -22 Q13 -14 3 -10Z', navy, white)
        shape('M-10 -20 L10 -33 L10 -27 L-7 -16Z', color)
        stripe(-7, -37, 4, -37, 2, '#9bb5cc')
        ctx.restore()
        stripe(handX - arm * 5, handY - 4, handX - arm * 5, handY + 3, 5, white)
      }
      stripe(handX, handY, handX + arm * 2, handY + 1, 9, skin)
    }

    ctx.save()
    ctx.translate(0, -53)
    shape('M-17 4 L-16 -11 L-26 -8 L-27 -17 Q-24 -26 -8 -28 L8 -28 Q24 -26 27 -17 L26 -8 L16 -11 L18 4 Q0 10 -17 4Z', shade(light,color,dark), navy)
    shape('M-24 -18 Q-17 -25 -7 -25 L-14 -20Z M-14 -14 L-8 2 L-15 1Z', '#ffffff66')
    shape('M16 -17 L16 2 L-1 3 L12 -1 L4 -6 L14 -5Z', '#34133244')
    stripe(-25, -10, -17, -13, 3, white)
    stripe(25, -10, 17, -13, 3, white)
    ctx.fillStyle = white
    ctx.textAlign = 'center'
    ctx.font = 'italic 900 15px Arial'
    ctx.fillText(String(p.I + 1), 0, -3)
    ctx.restore()

    ctx.translate(side * 2, -91)
    stripe(0, 5, 0, 12, 14, shadow)
    if (p.I % 2) shape('M-12 -5 Q-34 -8 -24 10 Q-18 21 -29 21 Q-9 27 -11 5Z', hair, navy)
    stripe(-15, -1, 15, -1, 9, shadow)
    shape('M-15 -6 Q-17 -22 0 -22 Q17 -22 15 -6 L14 4 Q10 13 0 14 Q-12 13 -14 4Z', shade(skin,skin,shadow), navy)
    if (p.Sign < 0) {
      shape('M-14 0 Q-21 -19 -7 -22 Q9 -29 17 -14 L14 0 L10 -9 Q-2 -5 -9 -10Z', hair)
      for (const eye of [-6, 6]) stripe(eye, -2, eye, 1, 3, navy)
      stripe(-2, 7, 3, 7, 1.6, shadow)
      shape('M-17 -10 Q0 -16 17 -10 L16 -5 Q0 -9 -16 -5Z', light)
    } else {
      shape('M-16 -8 Q-20 -24 1 -23 Q22 -21 15 -5 L13 7 L8 12 L4 10 L-3 13 L-10 11Z', hair)
      shape('M-17 -6 Q0 1 17 -6 L16 -1 Q0 6 -16 -1Z', white)
    }
    shape('M-17 -9 Q-17 -25 0 -25 Q17 -24 17 -9 Q1 -4 -17 -9Z', shade(light,color,dark), navy)
    shape('M-13 -12 Q-11 -21 -2 -22 Q-9 -17 -8 -11Z', '#ffffff70')
    if (p.Sign < 0) shape('M-17 -9 Q0 -14 17 -9 L21 -5 Q6 -9 -15 -5Z', dark)
    ctx.restore()
  }
}
