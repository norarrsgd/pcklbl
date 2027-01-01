import { BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, Float32BufferAttribute, Group, HemisphereLight, InstancedMesh, LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial, MeshBasicMaterial, Object3D, PlaneGeometry, RepeatWrapping, Scene, SphereGeometry, SRGBColorSpace } from 'three'
import { batchStatic } from './batch.ts'

const matte = (color: string, roughness = .86) => new MeshStandardMaterial({ color, roughness })
const unit = new BoxGeometry(1, 1, 1)
const paint = matte('#f3f5e8')
const steel = matte('#293d47', .38)
const trim = matte('#82c5ca')

function box(parent: Object3D, material: MeshStandardMaterial, x: number, y: number, z: number, w: number, h: number, d: number, shadow = false) {
  const m = new Mesh(unit, material)
  m.position.set(x, y, z); m.scale.set(w, h, d)
  m.castShadow = shadow; m.receiveShadow = true; parent.add(m)
  return m
}

function net(parent: Object3D) {
  const points: number[] = []
  const top = (x: number) => 2.84 + .16 * Math.abs(x) / 11
  for(let x = -10.9; x <= 11; x += .38) points.push(x, .14, 0, x, top(x), 0)
  for(let y = .15; y < 2.84; y += .30) points.push(-11, y, 0, 11, y, 0)
  const geometry = new BufferGeometry().setAttribute('position',new Float32BufferAttribute(points,3))
  parent.add(new LineSegments(geometry,new LineBasicMaterial({color:'#142c3b',transparent:true,opacity:.81})))
  // White tape and taper toward the centre, like a regulation net.
  for(const sign of [-1,1]) {
    const tape=box(parent,paint,sign*5.5,2.92,0,11,.14,.11,true)
    tape.rotation.z=sign*.0145
    box(parent,steel,sign*11,1.49,0,.23,3.23,.23,true)
    box(parent,steel,sign*11,.05,0,.90,.11,.85)
    box(parent,trim,sign*11,3.08,0,.33,.27,.33,true)
  }
}

function stands(parent: Object3D) {
  const cement=matte('#506c79'), bench=matte('#22495e'), riser=matte('#123446'), panels=matte('#0c354a'), gold=matte('#d5ae65'), rail=matte('#91abb2',.45)
  box(parent,panels,0,2.05,-34,68,4.1,.65,true)
  box(parent,trim,0,4.15,-34,68,.16,.9)
  for(const x of [-30,-18,-6,6,18,30]) {
    box(parent,riser,x,2.1,-33.62,10.9,2.5,.18)
    box(parent,gold,x,1.15,-33.49,9.8,.09,.05)
    box(parent,trim,x,2.0,-33.46,5.6,.26,.07)
  }
  // Tiered bleachers with real steps, gaps and dense instanced spectator silhouettes.
  const rows=7, columns=66, count=rows*columns
  const bodies=new InstancedMesh(new CylinderGeometry(.24,.31,.86,7),matte('#ffffff'),count)
  const heads=new InstancedMesh(new SphereGeometry(.23,8,6),matte('#ffffff'),count)
  const temp=new Object3D(), color=new Color()
  const shirts=['#dce2d0','#e9b76f','#2f9fa4','#647cae','#b75b5d','#526779','#f6e8ba','#496f66','#8f6d98']
  const skins=['#e9b680','#ca8d63','#9a624b','#714b3b']
  let index=0, seed=173
  const random=()=> (seed=seed*16807%2147483647)/2147483647
  for(let row=0;row<rows;row++) {
    const z=-36.5-row*2.05, h=4.6+row*1.48
    box(parent,cement,0,h/2,z,64,h,2.03)
    for(const x of [-22,-7.3,7.3,22]) box(parent,bench,x,h+.10,z,13.5,.20,.83)
    box(parent,rail,0,h+.15,z-1.02,64,.13,.10)
    for(let col=0;col<columns;col++) {
      const x=(col-(columns-1)/2)*.96 + (random()-.5)*.12
      const occupied=Math.abs(x%14.7)>1.05 && random()>.035
      const s=occupied?.95+random()*.30:0
      const rotation=(random()-.5)*.65, shirt=shirts[Math.floor(random()*shirts.length)], skin=skins[Math.floor(random()*skins.length)]
      if(!occupied)continue
      temp.scale.set(s,s,s);temp.rotation.set(0,rotation,0);temp.position.set(x,h+.60,z-.12);temp.updateMatrix()
      bodies.setMatrixAt(index,temp.matrix);bodies.setColorAt(index,color.set(shirt))
      temp.position.y=h+1.13*s;temp.updateMatrix();heads.setMatrixAt(index,temp.matrix);heads.setColorAt(index,color.set(skin));index++
    }
  }
  bodies.count=heads.count=index
  bodies.computeBoundingSphere();heads.computeBoundingSphere()
  parent.add(bodies,heads)
  // Side walls are outside the playing envelope, retaining side-line recovery space.
  for(const sign of [-1,1]) {
    box(parent,panels,sign*27,1.65,-3,1,3.3,62,true)
    box(parent,trim,sign*27,3.33,-3,1.15,.16,62)
    for(let z=-31;z<=24;z+=5) box(parent,riser,sign*26.42,1.68,z,.13,2.9,4.65)
    for(const z of [-31,19]) {
      const post=new Mesh(new CylinderGeometry(.14,.21,19,8),steel);post.position.set(sign*29,9.5,z);parent.add(post)
      for(const dx of [-.8,0,.8]) box(parent,paint,sign*29+dx,19,z, .62,.37,.47)
    }
  }
  // Back wall and light bands are behind the stands.
  box(parent,riser,0,15,-53,75,30,.75)
  box(parent,trim,0,19,-52.50,73,.34,.2)
  box(parent,rail,0,21.2,-52.45,73,.44,.22)
}

export function arena(scene: Scene) {
  const root=new Group();scene.add(root)
  const apron=matte('#204b63'), court=matte('#3065a4'), kitchen=matte('#4aafaa'), border=matte('#152e48')
  box(root,matte('#23404e'),0,-.26,-8,92,.15,113)
  const apronSurface=box(root,apron,0,-.11,0,54,.2,70)
  box(root,border,0,-.045,0,20.8,.16,44.8)
  const playingSurface=box(root,court,0,.005,0,20,.10,44)
  const kitchenSurface=box(root,kitchen,0,.059,0,20,.018,14)
  for(const x of [-10,10]) box(root,paint,x,.078,0,.16,.014,44.16)
  for(const z of [-22,-7,7,22]) box(root,paint,0,.078,z,20.16,.014,.16)
  for(const z of [-14.5,14.5]) box(root,paint,0,.078,z,.16,.014,15)
  net(root);stands(root)
  const ambient=new HemisphereLight('#bde7ff','#655f74',2.1);scene.add(ambient)
  const sun=new DirectionalLight('#fff0ce',3.3);sun.position.set(-19,37,17);sun.castShadow=true
  sun.shadow.mapSize.set(1024,1024); sun.shadow.camera.left=-24;sun.shadow.camera.right=24;sun.shadow.camera.top=34;sun.shadow.camera.bottom=-34;sun.shadow.camera.near=1;sun.shadow.camera.far=100
  sun.shadow.bias=-.0003;sun.shadow.normalBias=.035
  scene.add(sun);scene.add(new DirectionalLight('#9ad7f5',.65).translateX(20))
  batchStatic(root)
  return { root, playingSurface, kitchenSurface, apronSurface }
}

// Original graphics are generated locally from code, not fetched as game assets.
export function dressArena(environment: ReturnType<typeof arena>) {
  const grain=document.createElement('canvas');grain.width=grain.height=128
  const ctx=grain.getContext('2d')!;let seed=2027
  const image=ctx.createImageData(128,128)
  for(let i=0;i<image.data.length;i+=4){seed=seed*16807%2147483647;const v=222+Math.floor(seed%33);image.data[i]=image.data[i+1]=image.data[i+2]=v;image.data[i+3]=255}
  ctx.putImageData(image,0,0)
  for(const mesh of [environment.playingSurface,environment.kitchenSurface,environment.apronSurface]) {
    const tex=new CanvasTexture(grain);tex.wrapS=tex.wrapT=RepeatWrapping;tex.repeat.set(mesh.scale.x/1.5,mesh.scale.z/1.5);tex.colorSpace=SRGBColorSpace;mesh.material.map=tex;mesh.material.needsUpdate=true
  }
  const boards=[{x:0,w:15,title:'PCKLBL',sub:'PARK CIRCUIT',color:'#e4ff63'},{x:-17,w:12,title:'ROAD TO PRO',sub:'PICKLEBALL TOUR',color:'#b7dbed'},{x:17,w:12,title:'PARK CIRCUIT',sub:'DOUBLES / SINGLES',color:'#b7dbed'}]
  for(const board of boards){
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=112
    const c=canvas.getContext('2d')!;c.fillStyle='#102b43';c.fillRect(0,0,512,112);c.fillStyle=board.color;c.fillRect(0,0,8,112);c.fillRect(504,0,8,112);c.textAlign='center';c.fillStyle=board.color;c.font='bold italic 45px Arial';c.fillText(board.title,256,47);c.fillStyle='#eaf5ee';c.font='bold 23px Arial';c.fillText(board.sub,256,83);
    const tex=new CanvasTexture(canvas);tex.colorSpace=SRGBColorSpace
    const sign=new Mesh(new PlaneGeometry(board.w,2.7),new MeshBasicMaterial({map:tex,toneMapped:false}));sign.position.set(board.x,2.15,-33.34);environment.root.add(sign)
  }
}
