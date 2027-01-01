import assert from 'node:assert/strict'
import { camera, projectToScreen, groundAt } from './src/components/three/space.ts'
import { pose } from './src/components/three/pose.ts'
const cam = camera()
for (const X of [-10, 0, 10]) for (const Y of [-25, -22, -7, 0, 7, 22, 25]) {
  const p = projectToScreen(cam, X, 0, Y)
  assert.ok(p.x >= 0 && p.x <= 1280 && p.y >= 0 && p.y <= 1080, `court fit ${X},${Y}: ${p.x},${p.y}`)
  const mapped = groundAt(cam, p.x, p.y)
  assert.ok(mapped && Math.hypot(mapped.X-X, mapped.Y-Y) < 1e-6, 'picking must invert the same camera')
}
assert.equal(groundAt(cam, NaN, 0), undefined)
const player = { X: 4, Y: 8, I: 0, Team: 0, Sign: 1, Lift: 0, Swing: 0, Clear: true, ServeWrist: 0, HitX: 1.5, HitY: -1.1, HitZ: 2.5, Feet: [{X:3.48,Y:8,Down:true},{X:4.52,Y:8.2,Down:false}] }
const rest = pose(player)
assert.equal(rest.feet[0].x,3.48); assert.equal(rest.feet[0].z,8)
assert.ok(rest.feet[1].y>rest.feet[0].y)
const jump=pose({...player,Lift:.6});assert.ok(jump.feet[0].y >= rest.feet[0].y+.59)
const contact=pose({...player,Swing:.25});assert.ok(contact.strike.distanceTo({x:5.5,y:2.5,z:6.9})<1e-8)
for (const sign of [1,-1]) for (const swing of [0,.25,.12,.01]) for (const height of [.5,2.1,5.3,8.2]) {
  const data=pose({...player,Sign:sign,Y:8*sign,Swing:swing,HitZ:height,HitY:-1.5*sign})
  for(const p of [data.hip,data.chest,data.head,...data.feet,...data.knees,...data.shoulders,...data.elbows,...data.hands,data.strike]) assert.ok(Number.isFinite(p.x+p.y+p.z))
}
console.log('Graphics coordinate and pose contract passed')

const { Scene, Box3, Vector3 } = await import('three')
const { arena } = await import('./src/components/three/arena.ts')
const { athlete } = await import('./src/components/three/athlete.ts')
const scene = new Scene(); const court = arena(scene)
const courtSize=new Box3().setFromObject(court.playingSurface).getSize(new Vector3());assert.ok(Math.abs(courtSize.x-20)<1e-6 && Math.abs(courtSize.z-44)<1e-6)
const rig = athlete(scene, 0)
const size = rig.root.children.length
for(let i=0;i<40;i++) {
  rig.update({...player,X:4+i*.04,Y:8+i*.1,Swing:i%2?.25:0},false)
  assert.equal(rig.root.children.length,size,'nothing accumulates each frame')
  assert.ok(rig.root.visible)
}
rig.update(player,true); assert.notEqual(rig.root.visible,false)
rig.hide();assert.equal(rig.root.visible,false)
console.log('Arena and reusable rig contract passed')

const { matchScene } = await import('./src/components/three/match-scene.ts')
const view = matchScene(new Scene())
const sample={Players:[player,{...player,I:1,X:-4},{...player,I:2,Team:1,Sign:-1,Y:-16},{...player,I:3,Team:1,Sign:-1,Y:-8}],Ball:{X:2,Y:-3,Z:4,Last:2,Shots:5,Chaser:0,Bounced:false,Smash:false,Tx:-5,Ty:7},Phase:'live',Target:{X:4,Y:-17},CanHit:true,CanSmash:false,Server:0,Side:1,Team:0,Released:true,ServeReady:false,Press:0}
view.update(sample)
assert.equal(view.athletes.filter(a=>a.root.visible).length,4)
assert.deepEqual(view.ball.position.toArray(),[2,4,-3]);assert.ok(view.ball.visible)
assert.ok(view.reach.visible&&view.target.visible&&view.bounce.visible)
view.update({...sample,Players:[sample.Players[0],sample.Players[2]],Ball:{...sample.Ball,Y:73},Phase:'ready',Released:false})
assert.equal(view.athletes.filter(a=>a.root.visible).length,2)
assert.ok(!view.ball.visible && !view.reach.visible && !view.bounce.visible)
console.log('Frame-driven visibility and cue tests passed')

const { readFileSync } = await import('node:fs')
const markup=readFileSync('index.html','utf8')
assert.match(markup,/id="graphics3d"/,'user can switch the rendering mode independently of gameplay')
const { chooseGraphics } = await import('./src/components/graphics.ts')
const draws=[];const changes=[];let created=0, lost
const mode=chooseGraphics(f=>draws.push(['2d',f]),()=>{created++;return {draw:f=>draws.push(['3d',f]),aim:()=>({X:7,Y:-12}),show(){},hide(){},dispose(){},setLost(callback){lost=callback}}},(name)=>changes.push(name))
mode.draw(sample);assert.equal(draws.at(-1)[0],'2d'); mode.select(true);mode.draw(sample);assert.equal(draws.at(-1)[0],'3d');assert.deepEqual(mode.aim(400,300),{X:7,Y:-12})
mode.select(false);mode.draw(sample);assert.equal(draws.at(-1)[0],'2d');mode.select(true);assert.equal(created,1);mode.draw(sample);assert.equal(draws.at(-1)[0],'3d');lost();assert.equal(draws.at(-1)[0],'2d','context loss redraws the last frame even while paused');mode.draw(sample);assert.equal(draws.at(-1)[0],'2d');assert.equal(changes.at(-1),'unavailable')
const failing=chooseGraphics(f=>draws.push(['fallback',f]),()=>{throw Error('no context')},name=>changes.push(name));failing.select(true);failing.draw(sample);assert.equal(draws.at(-1)[0],'fallback');assert.equal(changes.at(-1),'unavailable')
console.log('Mode switch and WebGL fallback contract passed')

const { fitCamera } = await import('./src/components/three/space.ts')
fitCamera(cam, [{X:15,Y:27},{X:-15,Y:27}],1/60)
for(const X of [-16,16]){const pt=projectToScreen(cam,X,0,27.5);assert.ok(pt.x>5&&pt.x<1275&&pt.y<1075,'camera keeps wide recovery in view')}
const wide=cam.fov
for(let i=0;i<60;i++)fitCamera(cam,[{X:5,Y:22},{X:-5,Y:-22}],1/60)
assert.ok(cam.fov<wide,'camera returns smoothly after wide recovery')
console.log('Adaptive framing keeps off-court movement visible')
const prepared=pose(player,.22,{X:6,Y:6,Z:3.3})
assert.ok(prepared.bat.distanceTo(rest.bat)>.2,'visual wind-up responds to pending swing before authoritative contact')
console.log('Pending swing cue passed')

const { controls } = await import('./src/components/controls.ts')
const options = {'#assist':{checked:false,disabled:true},'#comic':{open:false},'#movePad':{},'#autoHit':{checked:true},'#dropServe':{checked:false},'#run':{checked:true}}
globalThis.document={querySelector:s=>options[s]??{},querySelectorAll:()=>[]}
globalThis.window={addEventListener(){}}
const inputCanvas={width:1280,height:1080,clientWidth:640,clientHeight:540,clientLeft:2,clientTop:2,getBoundingClientRect:()=>({left:20,top:30})}
const input=controls(inputCanvas,{open:false},()=>{},()=>({X:0,Y:-10}),(x,y)=>groundAt(cam,x,y))
const pick=projectToScreen(cam, -5,0,-17)
inputCanvas.onpointerdown({clientX:22+pick.x/2,clientY:32+pick.y/2})
const command=input.read();assert.ok(command.Hit && command.Aim&&Math.hypot(command.Aim.X+5,command.Aim.Y+17)<1e-6)
console.log('3D pointer aim uses the authoritative court coordinates at scaled CSS size')
