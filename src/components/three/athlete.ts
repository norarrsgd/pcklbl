import { BoxGeometry, CapsuleGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Scene, SphereGeometry, Vector3 } from 'three'
import type { Player, Frame } from '../../game/engine'
import { pose } from './pose.ts'

const ball=new SphereGeometry(1,14,10), bar=new CylinderGeometry(1,1,1,10), taper=new CylinderGeometry(.78,1,1,12), capsule=new CapsuleGeometry(.5,1,5,12), box=new BoxGeometry(1,1,1)
const up=new Vector3(0,1,0)
const material=(color: string, roughness=.78)=>new MeshStandardMaterial({color,roughness})
const kits=[['#ed693e','#283c45','#f5bb85','#4c3629','#f8e5cd'],['#f4c04e','#203a50','#be8055','#382b28','#f5e8a4'],['#7861d4','#263b54','#e7b289','#372a37','#e4dfff'],['#ce6aab','#27374b','#935c44','#222026','#f9dcea']]
const navy=material('#172d38'), sole=material('#dce3d9'), eyes=material('#263544'), carbon=material('#172634',.40)
function segment(m: Mesh,a: Vector3,b: Vector3,rx: number,rz=rx) {
  const direction=b.clone().sub(a), height=direction.length()
  m.position.copy(a).lerp(b,.5);m.quaternion.setFromUnitVectors(up,direction.lengthSq()>.000001?direction.normalize():up)
  m.scale.set(rx,Math.max(.015,height),rz)
}
function oval(mesh: Mesh,p: Vector3,x: number,y: number,z: number) {mesh.position.copy(p);mesh.scale.set(x,y,z)}
function offset(p: Vector3,x: number,y: number,z: number) {return p.clone().add(new Vector3(x,y,z))}

export function athlete(scene: Scene, i: number) {
  const root=new Group();scene.add(root)
  const [color,shortsColor,skinColor,hairColor,trimColor]=kits[i]
  const jersey=material(color), shorts=material(shortsColor), skin=material(skinColor), hair=material(hairColor), trim=material(trimColor), shoes=material('#f1ebe0')
  function part(geometry: typeof ball|typeof bar|typeof taper|typeof capsule|typeof box,mat: MeshStandardMaterial) {
    const m=new Mesh(geometry,mat);m.castShadow=true;m.receiveShadow=true;root.add(m);return m
  }
  const pelvis=part(ball,shorts), torso=part(taper,jersey), back=part(ball,jersey), collar=part(ball,trim), neck=part(bar,skin), face=part(ball,skin), hairTop=part(ball,hair)
  const nose=part(ball,skin), leftEye=part(ball,eyes),rightEye=part(ball,eyes), leftEar=part(ball,skin),rightEar=part(ball,skin), sleeve=part(ball,jersey)
  const print=part(box,trim), belt=part(bar,trim), paddle=part(ball,carbon), paddleEdge=part(ball,trim), paddleGrip=part(bar,navy)
  const pony=i%2===1?part(capsule,hair):undefined
  const band=i%2===1?part(ball,trim):undefined
  const chestWidth=i%2===1?.70:.78
  const limbs=Array.from({length:2},()=>({thigh:part(taper,shorts),knee:part(ball,skin), shin:part(taper,skin), calf:part(ball,skin), sock:part(bar,sole), shoe:part(ball,shoes), outsole:part(ball,navy), shoulder:part(ball,jersey), upper:part(taper,skin),elbow:part(ball,skin),fore:part(taper,skin),hand:part(ball,skin),wristband:part(bar,trim),sleeve:part(taper,jersey)}))
  function update(p: Player, upgraded: boolean, frame?: Frame) {
    root.visible=true
    const a=pose(p,p.I===0?frame?.Press:0,frame?.Phase==='live'?frame.Ball:undefined), sign=p.Sign<0?-1:1, forward=-sign
    jersey.color.set(upgraded?'#249d99':color)
    oval(pelvis,a.hip,.65,.39,.38)
    segment(torso,offset(a.hip,0,.20,0),offset(a.chest,0,.28,0),chestWidth,.39)
    oval(back,a.chest,chestWidth*.9,.56,.35)
    oval(collar,offset(a.head,0,-.64,0),.36,.16,.27)
    segment(neck,offset(a.chest,0,.42,0),offset(a.head,0,-.33,0),.19)
    oval(face,a.head,.35,.46,.34)
    oval(hairTop,offset(a.head,0,.18,.08*sign),.37,.32,.35)
    if(pony){pony.position.copy(offset(a.head,0,-.11,.40*sign));pony.scale.set(.30,.46,.30);pony.rotation.x=sign*.40}
    if(band)oval(band,offset(a.head,0,.13,.04*forward),.365,.075,.35)
    oval(nose,offset(a.head,0,-.05,.31*forward),.11,.11,.10)
    for(const [e,dir] of [[leftEye,-1],[rightEye,1]] as const) oval(e,offset(a.head,dir*.13,.06,.30*forward),.05,.04,.031)
    oval(leftEar,offset(a.head,-.33,-.03,0),.075,.12,.08);oval(rightEar,offset(a.head,.33,-.03,0),.075,.12,.08)
    oval(sleeve,offset(a.chest,0,.04,.35*sign),.51,.12,.09)
    print.position.copy(offset(a.chest,0,-.09,.415*sign));print.scale.set(.44,.25,.025)
    segment(belt,offset(a.hip,0,.29,0),offset(a.hip,0,.40,0),.63,.37)
    for(let j=0;j<2;j++) {
      const l=limbs[j],foot=a.feet[j],knee=a.knees[j],hip=a.hips[j],s=a.shoulders[j],e=a.elbows[j],hand=a.hands[j]
      const hem=hip.clone().lerp(knee,.69)
      segment(l.thigh,hip,hem,.32,.30)
      segment(l.shin,knee,offset(foot,0,.29,0),.19,.17)
      oval(l.knee,knee,.205,.23,.19)
      oval(l.calf,knee.clone().lerp(foot,.43),.18,.37,.16)
      segment(l.sock,offset(foot,0,.10,0),offset(foot,0,.42,0),.18,.17)
      oval(l.shoe,offset(foot,0,.02,forward*.16),.25,.16,.48)
      oval(l.outsole,offset(foot,0,-.08,forward*.16),.26,.075,.49)
      // Exposed thigh under the hem is rendered with the same articulated knee.
      l.knee.scale.y=Math.max(.25,hem.distanceTo(knee)*.85);l.knee.position.copy(hem).lerp(knee,.58)
      oval(l.shoulder,s,.29,.29,.27)
      const cuff=s.clone().lerp(e,.43)
      segment(l.sleeve,s,cuff,.27,.25);segment(l.upper,cuff,e,.18,.17)
      oval(l.elbow,e,.17,.16,.16);segment(l.fore,e,hand,.14,.14);oval(l.hand,hand,.17,.20,.14)
      segment(l.wristband,e.clone().lerp(hand,.80),e.clone().lerp(hand,.95),.16)
    }
    // Geometry lies in the paddle's local XY plane. Thin, bevel-like rim and face.
    oval(paddleEdge,a.bat,.46,.61,.085);oval(paddle,a.bat,.40,.53,.098)
    paddle.quaternion.setFromUnitVectors(up,a.batDirection);paddleEdge.quaternion.copy(paddle.quaternion)
    segment(paddleGrip,a.hands[1],a.bat.clone().addScaledVector(a.batDirection,-.43),.075)
  }
  return {root,update,hide:()=>{root.visible=false}}
}
