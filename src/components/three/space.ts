import { PerspectiveCamera, Plane, Raycaster, Vector2, Vector3 } from 'three'
import { courtWidth, courtHeight } from '../projection.ts'
import type { Point } from '../../game/engine'

const ground = new Plane(new Vector3(0, 1, 0), 0)
const ray=new Raycaster(), ndc=new Vector2(), scratch=new Vector3()
const offsets=[-1.4,1.4], heights=[0,6.5]

export function camera() {
  const view = new PerspectiveCamera(35, courtWidth / courtHeight, .5, 240)
  view.position.set(0, 28, 55)
  view.lookAt(0, 0, 4)
  view.updateMatrixWorld()
  return view
}

export function groundAt(view: PerspectiveCamera, x: number, y: number): Point | undefined {
  if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || y < 0 || x > courtWidth || y > courtHeight) return
  ray.setFromCamera(ndc.set(x / courtWidth * 2 - 1, 1 - y / courtHeight * 2), view)
  const p = ray.ray.intersectPlane(ground, scratch)
  if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) return { X: p.x, Y: p.z }
}

// Widen only when a player is near the recovery boundary. This camera is also
// used for aim picking, so there is no second projection to drift out of sync.
export function fitCamera(view: PerspectiveCamera, players: Point[], delta: number) {
  let overscan = 0
  for (const p of players) for (const x of offsets) for (const y of heights) {
    const v = scratch.set(p.X+x,y,p.Y+.55).project(view)
    if(Number.isFinite(v.x+v.y)) overscan=Math.max(overscan,Math.abs(v.x)/.92,Math.abs(v.y)/.94)
  }
  const needed = Math.max(35,Math.min(54,2*Math.atan(Math.tan(view.fov*Math.PI/360)*overscan)*180/Math.PI))
  const fov = needed>view.fov?needed:view.fov+(needed-view.fov)*Math.min(1,Math.max(0,delta)*3)
  if(Math.abs(fov-view.fov)>.002){view.fov=fov;view.updateProjectionMatrix()}
}
