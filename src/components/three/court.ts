import { Scene, WebGLRenderer, PCFSoftShadowMap, SRGBColorSpace, Mesh, InstancedMesh, LineSegments, Light, Material, Texture } from 'three'
import type { Frame } from '../../game/engine'
import type { CourtView } from '../graphics.ts'
import { courtWidth, courtHeight } from '../projection.ts'
import { camera, groundAt, fitCamera } from './space.ts'
import { matchScene } from './match-scene.ts'
import { dressArena } from './arena.ts'

export function court3d(surface: HTMLCanvasElement): CourtView {
  const canvas=document.createElement('canvas')
  canvas.className='court3d';canvas.setAttribute('aria-hidden','true');canvas.hidden=true
  // Do not try to reuse Phaser's 2D context for WebGL; keep original input canvas.
  const context=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'default'})
  if(!context) throw new Error('WebGL2 unavailable')
  const renderer=new WebGLRenderer({canvas,context,antialias:true,alpha:false})
  const scene=new Scene(), view=camera()
  let graph: ReturnType<typeof matchScene>
  try {
    renderer.outputColorSpace=SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=PCFSoftShadowMap
    graph=matchScene(scene);dressArena(graph.environment)
  } catch (error) {renderer.dispose();if(!context.isContextLost())renderer.forceContextLoss();throw error}
  surface.after(canvas)
  let width=0,height=0,dpr=0,disposed=false, lost=()=>{}
  let measuredWidth=0,measuredHeight=0
  function measure() {
    measuredWidth=Math.max(1,Math.round(surface.clientWidth||courtWidth))
    measuredHeight=Math.max(1,Math.round(surface.clientHeight||courtHeight))
  }
  measure()
  const observer=typeof ResizeObserver==='undefined'?undefined:new ResizeObserver(measure)
  if(observer)observer.observe(surface);else window.addEventListener('resize',measure)
  function failure(e: Event) {e.preventDefault();lost()}
  canvas.addEventListener('webglcontextlost',failure)
  return {
    show(){measure();canvas.hidden=false;surface.classList.add('court-underlay')},
    setLost(callback){lost=callback},
    aim(x,y){return groundAt(view,x,y)},
    draw(frame: Frame,delta: number) {
      if(disposed)throw new Error('Renderer disposed')
      const w=measuredWidth,h=measuredHeight
      const ratio=Math.min(1.5,window.devicePixelRatio||1,1600/w,1400/h)
      if(w!==width||h!==height||ratio!==dpr){width=w;height=h;dpr=ratio;renderer.setPixelRatio(ratio);renderer.setSize(w,h,false)}
      fitCamera(view,frame.Players,delta);graph.update(frame,delta);renderer.render(scene,view)
    },
    dispose(){
      if(disposed)return;disposed=true;canvas.removeEventListener('webglcontextlost',failure);canvas.hidden=true;surface.classList.remove('court-underlay')
      observer?.disconnect();if(!observer)window.removeEventListener('resize',measure)
      // Scene uses only locally owned meshes/materials and shared immutable geometry.
      // Free GPU allocations for the closed renderer; Three can upload shared CPU geometries again.
      const geometry=new Set<Mesh['geometry']>(),materials=new Set<Material>()
      scene.traverse(object=>{if(object instanceof InstancedMesh)object.dispose();if(object instanceof Mesh||object instanceof LineSegments){geometry.add(object.geometry);for(const mat of Array.isArray(object.material)?object.material:[object.material])materials.add(mat)}if(object instanceof Light&&'shadow' in object){const light=object as Light&{shadow?:{dispose():void}};light.shadow?.dispose()}})
      for(const g of geometry)g.dispose();for(const m of materials){for(const value of Object.values(m))if(value instanceof Texture)value.dispose();m.dispose()}renderer.dispose();if(!context.isContextLost())renderer.forceContextLoss();canvas.remove()
    }
  }
}
