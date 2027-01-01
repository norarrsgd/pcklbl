import { CircleGeometry, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, RingGeometry, Scene, SphereGeometry, Vector3 } from 'three'
import type { Frame } from '../../game/engine'
import { athlete } from './athlete.ts'
import { arena } from './arena.ts'
import { batchAthletes, batchStatic } from './batch.ts'

const flat = (color: string, opacity=1) => new MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity===1})
function marker(scene: Scene, geometry: CircleGeometry|RingGeometry|PlaneGeometry, color: string, opacity=1) {
  const mesh=new Mesh(geometry,flat(color,opacity));mesh.rotation.x=-Math.PI/2;mesh.position.y=.098;scene.add(mesh);mesh.visible=false;return mesh
}

export function matchScene(scene: Scene) {
  scene.background=new Color('#8aa8bb')
  const environment=arena(scene)
  const athletes=Array.from({length:4},(_,i)=>athlete(scene,i))
  const syncAthletes=batchAthletes(scene,athletes.map(a=>a.root))
  const ball=new Group(), core=new Mesh(new SphereGeometry(.17,18,12),new MeshStandardMaterial({color:'#dafa46',roughness:.53,emissive:'#819b14',emissiveIntensity:.25}))
  core.castShadow=true;ball.add(core);scene.add(ball)
  const holes=new SphereGeometry(.026,6,4), holeMat=new MeshStandardMaterial({color:'#5c731c',roughness:1})
  for(let i=0;i<15;i++) {
    const y=1-2*(i+.5)/15, angle=i*2.399963, r=Math.sqrt(1-y*y)
    const hole=new Mesh(holes,holeMat);hole.position.set(.167*r*Math.cos(angle),.167*y,.167*r*Math.sin(angle));ball.add(hole)
  }
  batchStatic(ball)
  const shadow=marker(scene,new CircleGeometry(.28,22),'#102936',.34)
  const reach=marker(scene,new RingGeometry(3.25,3.38,64),'#edff87',.88)
  const reachFill=marker(scene,new CircleGeometry(3.25,48),'#dafa46',.10);reachFill.position.y=.094
  const target=marker(scene,new RingGeometry(.46,.70,36),'#eaff54');target.position.y=.112
  const targetCenter=marker(scene,new CircleGeometry(.15,20),'#eaff54');targetCenter.position.y=.116
  const bounce=marker(scene,new CircleGeometry(.26,20),'#fffce8',.87)
  const serve=marker(scene,new PlaneGeometry(10,4),'#dafa46',.17)
  const receive=marker(scene,new PlaneGeometry(10,15),'#dafa46',.16)
  const shoeMarks=Array.from({length:2},()=>marker(scene,new CircleGeometry(.30,18),'#dafa46',.70))
  const readyGlow=new Mesh(new SphereGeometry(.31,12,8),new MeshBasicMaterial({color:'#dcff58',transparent:true,opacity:.22,depthWrite:false}));scene.add(readyGlow)
  const trail=Array.from({length:7},(_,i)=>{
    const m=new Mesh(new SphereGeometry(.17-i*.014,9,6),flat('#daff62',.24-i*.025));scene.add(m);m.visible=false;return m
  })
  const history=Array.from({length:trail.length},()=>new Vector3())
  let historyStart=0,historyCount=0
  const hitFlash=new Mesh(new SphereGeometry(.45,10,8),flat('#fff2a2',.44));scene.add(hitFlash);hitFlash.visible=false
  let flash=0
  function update(f: Frame, delta=1/60) {
    for(const rig of athletes) rig.hide()
    for(const p of f.Players) athletes[p.I]?.update(p,p.I===0&&!!f.Story?.Kit,f)
    syncAthletes()
    const b=f.Ball, p=f.Players.find(x=>x.I===0), server=f.Players.find(x=>x.I===f.Server), ready=f.Phase==='ready', live=f.Phase==='live'
    const held=ready&&!f.Released&&server ? -1.15*server.Sign : 0
    ball.visible=Number.isFinite(b.X+b.Y+b.Z)&&Math.abs(b.Y)<65&&Math.abs(b.X)<48&&b.Z>=-.5&&b.Z<45
    if(ball.visible){ball.position.set(b.X+held,Math.max(.17,b.Z),b.Y);ball.rotation.y+=Math.min(delta,.1)*9;shadow.position.set(b.X+held,.099,b.Y)}
    shadow.visible=ball.visible;shadow.scale.setScalar(1+Math.max(0,b.Z)*.03)
    if(live&&ball.visible){historyStart=(historyStart+trail.length-1)%trail.length;history[historyStart].copy(ball.position);historyCount=Math.min(historyCount+1,trail.length)}else historyCount=0
    trail.forEach((m,i)=>{m.visible=live&&i<historyCount;if(m.visible)m.position.copy(history[(historyStart+i)%trail.length]);m.material.color.set(b.Smash?'#ff9c48':'#dcff62')})
    reach.visible=reachFill.visible=!!p&&live&&b.Last>=2&&(b.Chaser===0||f.CanHit||f.CanSmash)
    if(p){reach.position.set(p.X,.106,p.Y);reachFill.position.set(p.X,.103,p.Y);reach.material.color.set(f.CanHit||f.CanSmash?'#e8ff44':'#f3f4ea');reachFill.material.color.copy(reach.material.color)}
    const aiming=ready&&f.Server===0||live&&b.Last>=2
    target.visible=targetCenter.visible=aiming
    target.position.set(f.Target.X,.112,f.Target.Y);targetCenter.position.set(f.Target.X,.116,f.Target.Y)
    bounce.visible=reach.visible&&!b.Bounced;bounce.position.set(b.Tx,.105,b.Ty)
    serve.visible=ready&&f.Server===0;serve.position.set(f.Side>0?5:-5,.100,24)
    receive.visible=ready;receive.position.set(f.Side>0?-5:5,.100,f.Team?14.5:-14.5)
    shoeMarks.forEach((m,i)=>{
      const shoe=p?.Feet[i];m.visible=!!shoe&&serve.visible
      if(shoe){m.position.set(shoe.X,.12,shoe.Y);m.material.color.set(shoe.Y>22.4&&shoe.X*f.Side>=.18&&shoe.X*f.Side<=9.82?'#dafa46':'#ff633b')}
    })
    readyGlow.visible=ball.visible&&ready&&f.Server===0&&f.ServeReady;readyGlow.position.copy(ball.position)
    if(ball.visible&&f.Sounds?.some(s=>s==='hit'||s==='smash'||s==='dink')) {flash=.16;hitFlash.position.copy(ball.position)}
    flash=Math.max(0,flash-Math.min(delta,.10));hitFlash.visible=flash>0;hitFlash.scale.setScalar(1+(.16-flash)*10);hitFlash.material.opacity=flash*2.8
  }
  return {environment,athletes,ball,reach,target,bounce,update}
}
