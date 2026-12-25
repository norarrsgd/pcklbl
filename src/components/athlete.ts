import type { Frame, Player } from '../game/engine'
import { project } from './projection.ts'

const kits = [
  ['#ffab64', '#ff5735', '#ad2642', '#ffbf89', '#b15b3e', '#342331'],
  ['#ffe997', '#ffb437', '#c05a21', '#ce815a', '#79412e', '#251e29'],
  ['#bfb5ff', '#8162f1', '#433494', '#f7b67f', '#a85a39', '#492b29'],
  ['#ffbfdc', '#e060bb', '#902f75', '#b96c49', '#673529', '#241d2b']
]
const lagoonKit = ['#81efe4', '#009b9b', '#085763', ...kits[0].slice(3)]
const navy = '#11233a', white = '#fffef5'
const paths = new Map<string, Path2D>()
// Sprite units per foot, matching the court projection: across, up and in depth.
const across = 34, up = 17, deep = 14.8
const SWING = .25, PRESS = .48
export type Mood = 'win' | 'lose' | ''
interface XY { x: number; y: number }
const mix = (a: XY, b: XY, k: number): XY => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k })
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v))
// A paddle pose: where the hand is, and which way the paddle points from it.
interface Pose extends XY { turn: number }
const pose = (x: number, y: number, dx: number, dy: number): Pose => ({ x, y, turn: Math.atan2(dy, dx) })
// Turns take the short way round.
const blend = (a: Pose, b: Pose, k: number): Pose => ({ ...mix(a, b, k),
  turn: a.turn + Math.atan2(Math.sin(b.turn - a.turn), Math.cos(b.turn - a.turn)) * k })
const PADDLE = 27

export function athletes(ctx: CanvasRenderingContext2D) {
  const motion = new Map<number, { X: number; Y: number; time: number; phase: number; amp: number; lean: number; bat: Pose }>()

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
  function shade(light: string, base: string, dark: string, bottom = 0) {
    const gradient = ctx.createLinearGradient(-18, bottom - 25, 18, bottom)
    gradient.addColorStop(0, light)
    gradient.addColorStop(.45, base)
    gradient.addColorStop(1, dark)
    return gradient
  }
  function bone(points: XY[], width: number, color: string) {
    ctx.beginPath()
    for (const point of points) ctx.lineTo(point.x, point.y)
    ctx.lineWidth = width
    ctx.strokeStyle = color
    ctx.stroke()
  }
  function paddle(bat: Pose, color: string, light: string) {
    ctx.save()
    ctx.translate(bat.x, bat.y)
    ctx.rotate(bat.turn + Math.PI / 2)
    stripe(0, 6, 0, -16, 6, navy)
    stripe(0, 5, 0, -14, 3, '#536383')
    shape('M-4 -11 Q-13 -15 -13 -22 L-12 -36 Q-12 -43 -5 -43 H5 Q12 -43 12 -36 L13 -22 Q13 -15 4 -11Z', navy, white)
    shape('M-10 -23 L9 -36 L10 -29 L-7 -18Z', color)
    shape('M-4 -17 L10 -27 L10 -24 L-1 -15Z', light)
    stripe(-8, -36, -8, -32, 2, '#809cb8')
    ctx.restore()
  }

  function arm(side: number, hand: XY, skin: string, shadow: string, color: string, dark: string) {
    const shoulder = { x: side * 16, y: -67 }
    const dx = hand.x - shoulder.x, dy = hand.y - shoulder.y
    const bend = clamp((36 - Math.hypot(dx, dy)) * .65, 0, 10)
    const elbow = { x: shoulder.x + dx * .5 + side * bend, y: shoulder.y + dy * .5 + bend }
    const wrist = mix(hand, elbow, .38)
    bone([shoulder, elbow, hand], 14, navy)
    bone([shoulder, elbow, hand], 10, shadow)
    bone([shoulder, elbow, hand].map(p => ({ x: p.x - 1, y: p.y - 1 })), 7, skin)
    ctx.save()
    ctx.translate(shoulder.x, shoulder.y)
    ctx.rotate(Math.atan2(elbow.y - shoulder.y, elbow.x - shoulder.x))
    shape('M-4 -7 Q5 -10 12 -7 L12 7 Q4 9 -4 7', color, navy)
    shape('M-3 5 Q6 4 11 1 V6 L-3 6Z', dark)
    stripe(9, -6, 9, 6, 2.5, white)
    ctx.restore()
    bone([wrist, mix(wrist, hand, .32)], 11, white)
    bone([hand, hand], 14, navy)
    bone([hand, hand], 10, skin)
    stripe(hand.x - 2, hand.y - 2, hand.x, hand.y - 3, 1.6, '#ffffff77')
  }

  return function drawPlayer(p: Player, ball: Frame['Ball'], live: boolean, press: number, mood: Mood, lagoon = false) {
    const { x, y, scale } = project(p.X, p.Y)
    const [light, color, dark, skin, shadow, hair] = lagoon ? lagoonKit : kits[p.I]
    const now = performance.now() / 1000
    const near = p.Sign > 0
    // Everyone keeps the paddle in their right hand; far players face the camera.
    const hand = near ? 1 : -1
    const last = motion.get(p.I)
    const dt = clamp(now - (last?.time ?? now), 0, .05)
    const dx = p.X - (last?.X ?? p.X), dy = p.Y - (last?.Y ?? p.Y)
    const jumped = Math.hypot(dx, dy) > 2
    const travel = jumped ? 0 : Math.hypot(dx, dy)
    const ease = 1 - Math.exp(-dt * 14)
    const amp = (last?.amp ?? 0) + ((travel > .002 ? 1 : 0) - (last?.amp ?? 0)) * ease
    const phase = (last?.phase ?? 0) + travel * 1.1
    const lean = (last?.lean ?? 0) + (clamp(travel && dx / travel, -1, 1) * .12 - (last?.lean ?? 0)) * ease
    const stride = Math.sin(phase) * amp
    const sideways = Math.abs(dx) > Math.abs(dy)

    const incoming = live && ball.Last >= 0 && Math.floor(ball.Last / 2) !== p.Team
    const distance = Math.hypot(ball.X - p.X, ball.Y - p.Y)
    const ready = incoming && distance < 14

    let goal = pose(hand * 34, -56, hand * .48, -1)
    if (ready && ball.Chaser === p.I) {
      goal = ball.Z > 6 ? pose(hand * 28, -102, hand * .15, -1) :
        (ball.X >= p.X ? 1 : -1) === hand ? pose(hand * 42, -64, hand, -.6) : pose(-hand * 6, -64, -hand, -.5)
    }
    if (p.ServeWrist && !p.Swing && !mood) goal = pose(-hand * 10, -p.ServeWrist * up, -hand, .65)
    if (mood === 'win') goal = pose(hand * 27, -106 - Math.sin(now * 9) * 4, hand * .1, -1)
    if (mood === 'lose') goal = pose(hand * 31, -44, hand * .85, 1)
    let bat = last && !jumped ? blend(last.bat, goal, ease) : goal

    let lunge = 0, jump = 0, dip = 0
    if (p.Swing > 0) {
      // Meet the ball where it was struck, hold for a beat, then follow through.
      const u = clamp(1 - p.Swing / SWING, 0, 1)
      const k = clamp((u - .3) / .7, 0, 1)
      const contact = { x: clamp(p.HitX * across, -90, 90), y: clamp(-p.HitZ * up + p.HitY * deep, -150, -16) }
      const overhead = p.HitZ > 5.5 || contact.y < -103
      const forehand = contact.x * hand >= -12
      // Keep foreshortened strokes visible beside the torso.
      if (overhead) contact.x = hand * Math.max(42, contact.x * hand)
      else if (Math.abs(contact.x) < 48) contact.x = hand * (forehand ? 48 : -48)
      lunge = clamp(contact.x * .42 - hand * 13, -26, 26)
      const reachX = contact.x - lunge - hand * 16
      const reachY = contact.y + 67
      const angle = p.ServeWrist ? Math.atan2((p.ServeWrist - p.HitZ) * up, -hand * 22) :
        Math.atan2(reachY, reachX) + hand * (overhead ? -.15 : forehand ? .32 : -.16)
      const meet = { x: contact.x - PADDLE * Math.cos(angle), y: contact.y - PADDLE * Math.sin(angle), turn: angle }
      const through = overhead ? pose(-hand * 12, -56, -hand, .5) :
        forehand ? pose(-hand * 12, -71, -hand, -.65) : pose(hand * 37, -79, hand * .8, -.7)
      const eased = k * k * (3 - 2 * k)
      bat = blend(meet, through, eased)
      lunge *= 1 - eased
      dip = clamp((contact.y + 62) * .22, 0, 9) * (1 - eased)
      if (overhead && ball.Smash && ball.Last === p.I) jump = Math.sin(Math.PI * clamp(u * 1.4, 0, 1)) * 14
    } else if (p.I === 0 && live && press > 0) {
      // A swing that has not met the ball still has to look like a swing.
      const u = clamp((1 - press / PRESS) / .6, 0, 1)
      const side = ball.X >= p.X ? 1 : -1
      bat = blend(pose(side === hand ? hand * 40 : -hand * 13, -54, side, -.3), pose(side === hand ? -hand * 12 : hand * 37, -71, -side, -.7), u * u * (3 - 2 * u))
    }
    motion.set(p.I, { X: p.X, Y: p.Y, time: now, phase, amp, lean, bat })

    const hop = mood === 'win' ? Math.abs(Math.sin(now * 9 + p.I)) * 11 : 0
    const lift = Math.max(jump, p.Lift * up) + hop
    const breathe = Math.sin(now * 3 + p.I * 2) * 1.2 * (1 - amp)
    const crouch = Math.max(dip, ready ? 5 : 0) + (mood === 'lose' ? 6 : 0)
    const bounce = Math.abs(stride) * 4

    ctx.save()
    ctx.translate(x, y)
    ctx.scale(scale, scale)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.fillStyle = '#081c395c'
    ctx.beginPath()
    const shrink = 1 - Math.min(.4, lift / 40)
    ctx.ellipse(6, 0, 36 * shrink, 10 * shrink, -.07, 0, Math.PI * 2)
    ctx.fill()
    if (!p.I) shape('M-9 17 L0 10 L9 17 L0 15Z', '#e4ff53', navy)
    ctx.translate(0, -lift)

    const hipDrop = crouch - bounce
    for (const leg of [-1, 1]) {
      const step = stride * leg
      const shoe = p.Feet[leg < 0 ? 0 : 1]
      const raise = shoe.Down || p.Lift ? 0 : (sideways ? 7 : 13)
      const knee = leg * (17 + crouch * .8) + (sideways ? step * 9 : step * 4) + lunge * .5
      const ankle = (shoe.X - p.X) * across + step * 4
      const sole = -5 - raise + (shoe.Y - p.Y) * deep
      const thigh = { x: leg * 10 + lunge * .65, y: -40 + hipDrop }
      const joint = { x: knee, y: -23 - raise * .5 }
      const foot = { x: ankle, y: sole }
      bone([thigh, joint, foot], 16, navy)
      bone([thigh, joint, foot], 12, shadow)
      stripe(knee - 2, joint.y, ankle - 2, sole, 7, skin)
      stripe(ankle, sole - 9, ankle, sole, 12, white)
      stripe(ankle - 5, sole - 10, ankle + 5, sole - 10, 2.5, color)
      ctx.save()
      ctx.translate(ankle, sole)
      ctx.scale(leg, 1)
      shape('M-8 -4 Q-7 -9 0 -8 Q5 -9 9 -5 Q18 -4 17 3 Q16 7 -7 5Z', white, navy)
      shape('M-7 0 Q2 3 16 0 L16 3 Q10 5 -7 4Z', '#99b6d0')
      shape('M-6 -5 L1 -2 L10 -4 L2 0 L-6 -1Z', color)
      stripe(4, -6, 2, -4, 1.5, navy)
      ctx.restore()
    }

    // Upper body: everything above the hips moves together.
    const tilt = lean + lunge * .007
    ctx.translate(lunge * .72, hipDrop + breathe - 43)
    ctx.rotate(tilt)
    ctx.translate(0, 43)
    // Undo the torso transform so leaning doesn't move the paddle off the ball.
    const bx = bat.x - lunge * .72, by = bat.y - hipDrop - breathe + 43
    const grip = {
      x: bx * Math.cos(tilt) + by * Math.sin(tilt),
      y: by * Math.cos(tilt) - bx * Math.sin(tilt) - 43,
      turn: bat.turn - tilt
    }
    const shoulder = { x: hand * 16, y: -67 }
    const reach = Math.hypot(grip.x - shoulder.x, grip.y - shoulder.y)
    const held = reach > 40 ? { ...mix(shoulder, grip, 40 / reach), turn: grip.turn } : grip
    const cross = clamp((16 - held.x * hand) / 24, 0, 1)
    const free = mood === 'win' ? { x: -hand * 31, y: -97 } :
      mix({ x: -hand * (30 + Math.abs(lunge) * .55), y: -49 + stride * 6 - lunge * hand * .5 },
        { x: -hand * 23, y: -44 }, cross)
    arm(-hand, free, skin, shadow, color, dark)
    function swingArm() {
      paddle(held, color, light)
      arm(hand, held, skin, shadow, color, dark)
    }
    if (near) swingArm()
    shape('M-17 -50 Q0 -54 17 -50 L23 -31 Q15 -27 5 -28 L0 -36 L-5 -28 Q-15 -27 -23 -31Z', shade('#506383', '#273755', navy, -29), navy)
    for (const side of [-1, 1]) {
      ctx.save()
      ctx.scale(side, 1)
      shape('M14 -46 L18 -46 L22 -32 L17 -31Z', color)
      stripe(7, -31, 19, -33, 1.6, white)
      ctx.restore()
    }
    shape('M-19 -72 Q0 -85 19 -72 L16 -55 Q21 -46 17 -44 Q0 -40 -17 -44 Q-21 -46 -16 -55Z', shade(light, color, dark, -44), navy)
    shape('M-17 -69 L-10 -62 L-13 -49 L-16 -47 L-14 -56Z', '#ffffff55')
    shape('M15 -67 L10 -52 L3 -48 L16 -50 L-13 -45 Q0 -42 17 -45 L14 -55Z', '#210f4144')
    shape('M-12 -75 Q0 -60 12 -75Z', dark)
    ctx.fillStyle = white
    ctx.textAlign = 'center'
    ctx.font = 'italic 900 17px Arial'
    ctx.fillText(String(p.I + 1), 0, -49)

    ctx.save()
    ctx.translate(clamp(held.x * .11, -4, 4), -92 + (mood === 'lose' ? 5 : 0))
    ctx.rotate(-lean - lunge * .005)
    if (p.I % 2) shape('M11 -4 Q30 -8 28 9 Q26 17 34 19 Q15 27 14 7Z', hair, navy)
    stripe(-19, 3, 19, 3, 11, navy)
    stripe(-19, 3, 19, 3, 7, skin)
    if (near) {
      shape('M-20 -9 L20 -9 L19 7 L16 5 L15 13 L10 11 Q0 19 -12 12 L-15 14 L-17 6 L-20 8Z', hair, navy)
      shape('M-16 0 L16 0 L13 7 L11 4 Q2 10 -9 8 L-6 5 L-14 7Z', '#ffffff18')
    } else {
      shape('M-19 -8 L19 -8 L18 7 Q16 19 0 19 Q-17 18 -18 7Z', shadow, navy)
      shape('M-17 -5 L16 -5 L15 7 Q13 15 0 16 Q-15 15 -16 7Z', skin)
      shape('M-19 6 L-21 -9 L20 -9 L19 6 L15 -1 L12 1 L12 -4 L-12 -4 L-16 4 L-16 0Z', hair)
      for (const eye of [-8, 8]) {
        stripe(eye, 3, eye, 7, 4, navy)
        stripe(eye - .6, 3, eye - .6, 3.5, 1.4, white)
        stripe(eye * 1.55, 9, eye * 1.3, 9, 2, shadow)
      }
      if (mood === 'win') shape('M-5 10 Q0 19 5 10Z', white, navy)
      else shape(mood === 'lose' ? 'M-3 14 Q0 10 3 14' : 'M-3 11 Q0 14 4 10', skin, navy)
    }
    shape('M-22 -5 Q-23 -26 -2 -27 Q22 -28 22 -6 Q0 1 -22 -5Z', shade(light, color, dark), navy)
    shape('M-19 -10 Q-17 -23 -5 -24 Q-13 -19 -12 -11Z', '#ffffff60')
    stripe(-2, -27, 2, -27, 3, white)
    if (near) {
      shape('M-9 -3 Q-8 -17 0 -16 Q8 -17 9 -3Z', hair, navy)
      shape('M-12 -7 Q0 -5 12 -7 V-2 Q0 0 -12 -2Z', dark, navy)
      stripe(-8, -4, 2, -4, 2, white)
    } else {
      shape('M-22 -6 Q0 -13 22 -6 L26 -1 Q2 -5 -18 0Z', dark, navy)
      shape('M-5 -16 L1 -22 V-18 L6 -19 L-1 -12 V-16Z', white)
    }
    ctx.restore()
    if (!near) swingArm()
    ctx.restore()
  }
}
