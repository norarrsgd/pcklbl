import { Vector3 } from 'three'
import type { Player, Frame } from '../../game/engine'
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v))
const ease = (u: number) => u * u * (3 - 2 * u)
const pair = () => [new Vector3(), new Vector3()]

export function createPose() {
  return {
    hip: new Vector3(), chest: new Vector3(), head: new Vector3(),
    hips: pair(), feet: pair(), knees: pair(), shoulders: pair(), elbows: pair(), hands: pair(),
    bat: new Vector3(), batDirection: new Vector3(), strike: new Vector3(),
    direction: new Vector3(), bend: new Vector3(), windup: new Vector3()
  }
}
type Pose = ReturnType<typeof createPose>

function place(out: Vector3, p: Player, sign: number, lift: number, x: number, y: number, z: number) {
  return out.set(p.X + x * sign, y + lift, p.Y + z * sign)
}

// Reuse scratch vectors for the bent joint, preserving both endpoints and the
// original limb-reach geometry even when the simulation reach is extended.
function joint(out: Vector3, a: Vector3, b: Vector3, state: Pose, x: number, y: number, z: number, length: number) {
  const direction = state.direction.copy(b).sub(a), distance = direction.length()
  if (distance > .001) direction.multiplyScalar(1 / distance)
  else direction.set(0, 1, 0)
  const offset = state.bend.set(x, y, z)
  offset.addScaledVector(direction, -offset.dot(direction))
  if (offset.lengthSq() < .0001) offset.set(0, 0, 1).addScaledVector(direction, -direction.z)
  const height = Math.sqrt(Math.max(.015, length * length - distance * distance / 4))
  return out.copy(a).lerp(b, .5).addScaledVector(offset.normalize(), height)
}

export function pose(p: Player, press=0, ball?: Pick<Frame['Ball'],'X'|'Y'|'Z'>, state=createPose()) {
  const sign = p.Sign < 0 ? -1 : 1, facing = -sign
  const lift = clamp(p.Lift, 0, 2)
  const {hip, chest, head, shoulders, hips, knees, feet, strike, bat, batDirection, hands, elbows, windup} = state
  // Feet are absolute engine coordinates, ordered by world X; reverse the far team.
  for(let i=0;i<2;i++) {
    const foot=p.Feet[sign<0?1-i:i]
    feet[i].set(foot.X,.16+lift+(foot.Down?0:.21),foot.Y)
  }
  strike.set(p.X+p.HitX,p.HitZ,p.Y+p.HitY)
  const high = p.HitZ > 5.5
  const swing = p.Swing > 0 ? clamp(p.Swing / .25, 0, 1) : 0
  const low = swing && !high ? clamp((2.7 - p.HitZ) * .22, 0, .55) : 0
  const twist = swing ? clamp(p.HitX * .085 * swing, -.28, .28) : 0
  place(hip,p,sign,lift,twist,2.66-low,-.10)
  place(chest,p,sign,lift,twist*2,3.85-low,-.31-(swing?.12:0))
  place(head,p,sign,lift,twist*2,5.22-low,-.40)
  for(let i=0;i<2;i++) {
    const side=i?1:-1
    place(shoulders[i],p,sign,lift,side*.75+twist*2,4.17-low,-.3)
    hips[i].set(hip.x+side*.42*sign,hip.y,hip.z)
    joint(knees[i],hips[i],feet[i],state,0,-.1,facing,1.48)
  }
  const side=ball&&ball.X<p.X?-1:1
  if(p.Swing>0) {
    place(bat,p,sign,lift,-.72,high?4.12:3.87-low,-.94).lerp(strike,ease(swing))
    batDirection.copy(bat).sub(shoulders[1])
  } else {
    if(p.ServeWrist) place(bat,p,sign,lift,.6,p.ServeWrist-lift,-.83)
    else {
      place(bat,p,sign,lift,side*sign*.72,ball?clamp(ball.Z*.36+2.6,2.8,4.8)-low:3.47-low,-.97)
      if(press>0) {
        place(windup,p,sign,lift,side*sign*1.36,ball?clamp(ball.Z*.43+2.2,2.4,5.1):3.5,.10)
        bat.lerp(windup,ease(clamp((.48-press)/.27,0,1)))
      }
    }
    batDirection.set(.13*sign,.75,-.52*sign)
  }
  if (batDirection.lengthSq() < .01) batDirection.set(0,1,0)
  batDirection.normalize()
  hands[1].copy(bat).addScaledVector(batDirection,-.66)
  place(hands[0],p,sign,lift,-.81,3.38-low,-.82)
  for(let i=0;i<2;i++) joint(elbows[i],shoulders[i],hands[i],state,(i?1:-1)*sign,-.5,sign,1.04)
  return state
}
