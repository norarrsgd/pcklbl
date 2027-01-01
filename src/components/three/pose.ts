import { Vector3 } from 'three'
import type { Player, Frame } from '../../game/engine'
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v))
const vector = (x: number, y: number, z: number) => new Vector3(x, y, z)
const ease = (u: number) => u * u * (3 - 2 * u)

// A bent joint halfway between endpoints. The endpoints always come from the
// simulation/pose, even when the visual reach exceeds the neutral limb length.
function joint(a: Vector3, b: Vector3, bend: Vector3, length: number) {
  const span = b.clone().sub(a), distance = span.length()
  const direction = distance > .001 ? span.multiplyScalar(1 / distance) : vector(0, 1, 0)
  const offset = bend.clone().addScaledVector(direction, -bend.dot(direction))
  if (offset.lengthSq() < .0001) offset.set(0, 0, 1).addScaledVector(direction, -direction.z)
  const height = Math.sqrt(Math.max(.015, length * length - distance * distance / 4))
  return a.clone().lerp(b, .5).addScaledVector(offset.normalize(), height)
}

export function pose(p: Player, press=0, ball?: Pick<Frame['Ball'],'X'|'Y'|'Z'>) {
  const sign = p.Sign < 0 ? -1 : 1, facing = -sign
  const lift = clamp(p.Lift, 0, 2)
  const point = (x: number, y: number, z: number) => vector(p.X + x * sign, y + lift, p.Y + z * sign)
  // Feet are absolute engine coordinates, not an independent walk animation.
  const feet = p.Feet.map(foot => vector(foot.X, .16 + lift + (foot.Down ? 0 : .21), foot.Y))
  const strike = vector(p.X + p.HitX, p.HitZ, p.Y + p.HitY)
  const high = p.HitZ > 5.5
  const swing = p.Swing > 0 ? clamp(p.Swing / .25, 0, 1) : 0
  const low = swing && !high ? clamp((2.7 - p.HitZ) * .22, 0, .55) : 0
  const twist = swing ? clamp(p.HitX * .085 * swing, -.28, .28) : 0
  const hip = point(twist, 2.66 - low, -.10)
  const chest = point(twist * 2, 3.85 - low, -.31 - (swing ? .12 : 0))
  const head = point(twist * 2, 5.22 - low, -.40)
  const shoulders = [point(-.75 + twist * 2, 4.17 - low, -.3), point(.75 + twist * 2, 4.17 - low, -.3)]
  const hips = [hip.clone().add(vector(-.42*sign,0,0)),hip.clone().add(vector(.42*sign,0,0))]
  // Feet array is ordered by world X; reverse on the far team to match the rig.
  if (sign < 0) feet.reverse()
  const knees = hips.map((h, i) => joint(h, feet[i], vector(0, -.1, facing), 1.48))
  const side=ball&&ball.X<p.X?-1:1
  const ready = point(side*sign*.72, ball?clamp(ball.Z*.36+2.6,2.8,4.8)-low:3.47-low, -.97)
  const windup=point(side*sign*1.36,ball?clamp(ball.Z*.43+2.2,2.4,5.1):3.5,.10)
  if(press>0)ready.lerp(windup,ease(clamp((.48-press)/.27,0,1)))
  const follow = point(-.72, high ? 4.12 : 3.87 - low, -.94)
  const bat = p.Swing > 0 ? follow.clone().lerp(strike, ease(swing)) : p.ServeWrist ? point(.6, p.ServeWrist - lift, -.83) : ready
  const batDirection = p.Swing > 0 ? bat.clone().sub(shoulders[1]) : vector(.13 * sign, .75, -.52 * sign)
  if (batDirection.lengthSq() < .01) batDirection.set(0,1,0)
  batDirection.normalize()
  const hand = bat.clone().addScaledVector(batDirection, -.66)
  const other = point(-.81, 3.38-low, -.82)
  const hands = [other, hand]
  const elbows = shoulders.map((s, i) => joint(s, hands[i], vector((i ? 1 : -1) * sign, -.5, sign), 1.04))
  return { hip, chest, head, hips, feet, knees, shoulders, elbows, hands, bat, batDirection, strike }
}
