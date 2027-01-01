import { BoxGeometry, CapsuleGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Scene, SphereGeometry, Vector3 } from 'three'
import type { Player, Frame } from '../../game/engine'
import { createPose, pose } from './pose.ts'

const ball=new SphereGeometry(1,14,10), bar=new CylinderGeometry(1,1,1,10), taper=new CylinderGeometry(.78,1,1,12), capsule=new CapsuleGeometry(.5,1,5,12), box=new BoxGeometry(1,1,1)
const up=new Vector3(0,1,0), direction=new Vector3()
const material=(color: string, roughness=.78)=>new MeshStandardMaterial({color,roughness})
const kits=[['#ed693e','#283c45','#f5bb85','#4c3629','#f8e5cd'],['#f4c04e','#203a50','#be8055','#382b28','#f5e8a4'],['#7861d4','#263b54','#e7b289','#372a37','#e4dfff'],['#ce6aab','#27374b','#935c44','#222026','#f9dcea']]
const navy=material('#172d38'), sole=material('#dce3d9'), eyes=material('#263544'), carbon=material('#172634',.40)
function segment(m: Mesh,a: Vector3,b: Vector3,rx: number,rz=rx) {
  direction.copy(b).sub(a);const height=direction.length()
  m.position.copy(a).lerp(b,.5);m.quaternion.setFromUnitVectors(up,direction.lengthSq()>.000001?direction.normalize():up)
  m.scale.set(rx,Math.max(.015,height),rz)
}
function oval(mesh: Mesh,p: Vector3,x: number,y: number,z: number) {mesh.position.copy(p);mesh.scale.set(x,y,z)}
function offset(out: Vector3,p: Vector3,x: number,y: number,z: number) {return out.set(p.x+x,p.y+y,p.z+z)}

export function athlete(scene: Scene, i: number) {
  const root=new Group();scene.add(root)
  const buffer=createPose(), scratchA=new Vector3(), scratchB=new Vector3(), hem=new Vector3(), cuff=new Vector3()
  const aOffset=(p:Vector3,x:number,y:number,z:number)=>offset(scratchA,p,x,y,z)
  const bOffset=(p:Vector3,x:number,y:number,z:number)=>offset(scratchB,p,x,y,z)
  let lagoon=false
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
    const a=pose(p,p.I===0?frame?.Press:0,frame?.Phase==='live'?frame.Ball:undefined,buffer), sign=p.Sign<0?-1:1, forward=-sign
    if(upgraded!==lagoon){lagoon=upgraded;jersey.color.set(upgraded?'#249d99':color)}
    oval(pelvis,a.hip,.65,.39,.38)
    segment(torso,aOffset(a.hip,0,.20,0),bOffset(a.chest,0,.28,0),chestWidth,.39)
    oval(back,a.chest,chestWidth*.9,.56,.35)
    oval(collar,aOffset(a.head,0,-.64,0),.36,.16,.27)
    segment(neck,aOffset(a.chest,0,.42,0),bOffset(a.head,0,-.33,0),.19)
    oval(face,a.head,.35,.46,.34)
    oval(hairTop,aOffset(a.head,0,.18,.08*sign),.37,.32,.35)
    if(pony){pony.position.copy(aOffset(a.head,0,-.11,.40*sign));pony.scale.set(.30,.46,.30);pony.rotation.x=sign*.40}
    if(band)oval(band,aOffset(a.head,0,.13,.04*forward),.365,.075,.35)
    oval(nose,aOffset(a.head,0,-.05,.31*forward),.11,.11,.10)
    oval(leftEye,aOffset(a.head,-.13,.06,.30*forward),.05,.04,.031);oval(rightEye,aOffset(a.head,.13,.06,.30*forward),.05,.04,.031)
    oval(leftEar,aOffset(a.head,-.33,-.03,0),.075,.12,.08);oval(rightEar,aOffset(a.head,.33,-.03,0),.075,.12,.08)
    oval(sleeve,aOffset(a.chest,0,.04,.35*sign),.51,.12,.09)
    print.position.copy(aOffset(a.chest,0,-.09,.415*sign));print.scale.set(.44,.25,.025)
    segment(belt,aOffset(a.hip,0,.29,0),bOffset(a.hip,0,.40,0),.63,.37)
    for(let j=0;j<2;j++) {
      const l=limbs[j],foot=a.feet[j],knee=a.knees[j],hip=a.hips[j],s=a.shoulders[j],e=a.elbows[j],hand=a.hands[j]
      hem.copy(hip).lerp(knee,.69)
      segment(l.thigh,hip,hem,.32,.30)
      segment(l.shin,knee,aOffset(foot,0,.29,0),.19,.17)
      oval(l.knee,knee,.205,.23,.19)
      oval(l.calf,scratchA.copy(knee).lerp(foot,.43),.18,.37,.16)
      segment(l.sock,aOffset(foot,0,.10,0),bOffset(foot,0,.42,0),.18,.17)
      oval(l.shoe,aOffset(foot,0,.02,forward*.16),.25,.16,.48)
      oval(l.outsole,aOffset(foot,0,-.08,forward*.16),.26,.075,.49)
      // Exposed thigh under the hem is rendered with the same articulated knee.
      l.knee.scale.y=Math.max(.25,hem.distanceTo(knee)*.85);l.knee.position.copy(hem).lerp(knee,.58)
      oval(l.shoulder,s,.29,.29,.27)
      cuff.copy(s).lerp(e,.43)
      segment(l.sleeve,s,cuff,.27,.25);segment(l.upper,cuff,e,.18,.17)
      oval(l.elbow,e,.17,.16,.16);segment(l.fore,e,hand,.14,.14);oval(l.hand,hand,.17,.20,.14)
      segment(l.wristband,scratchA.copy(e).lerp(hand,.80),scratchB.copy(e).lerp(hand,.95),.16)
    }
    // Geometry lies in the paddle's local XY plane. Thin, bevel-like rim and face.
    oval(paddleEdge,a.bat,.46,.61,.085);oval(paddle,a.bat,.40,.53,.098)
    paddle.quaternion.setFromUnitVectors(up,a.batDirection);paddleEdge.quaternion.copy(paddle.quaternion)
    segment(paddleGrip,a.hands[1],scratchA.copy(a.bat).addScaledVector(a.batDirection,-.43),.075)
  }
  return {root,update,hide:()=>{root.visible=false}}
}
