import type { Frame, Point } from '../game/engine'
import { unproject } from './projection.ts'

export interface CourtView {
  draw(frame: Frame, delta: number): void
  aim(x: number, y: number): Point | undefined
  show(): void
  hide(): void
  dispose(): void
  setLost(callback: () => void): void
}
type Renderer = '2d' | '3d' | 'unavailable'

export function chooseGraphics(draw2d: (frame: Frame) => void, create3d: () => CourtView, changed: (mode: Renderer) => void) {
  let view: CourtView | undefined, active=false, unavailable=false
  let latest: Frame | undefined
  function fallback() {
    active=false;unavailable=true
    view?.hide();view?.dispose();view=undefined
    changed('unavailable')
    if(latest) draw2d(latest)
  }
  function select(wanted: boolean) {
    if(!wanted) {active=false;view?.hide();changed(unavailable?'unavailable':'2d');return}
    if(unavailable)return
    try {
      view??=create3d()
      view.setLost(fallback)
      view.show();active=true;changed('3d')
    } catch {fallback()}
  }
  return {
    select,
    aim(x: number,y: number){return active&&view?view.aim(x,y):unproject(x,y)},
    draw(frame: Frame, delta=1/60) {
      latest=frame
      if(active&&view){try{view.draw(frame,delta)}catch{fallback()}return}
      draw2d(frame)
    },
    dispose(){active=false;view?.hide();view?.dispose();view=undefined;latest=undefined}
  }
}
