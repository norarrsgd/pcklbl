import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import './generated/wasm_exec.js'
import {court} from './src/components/court.ts'

const html=readFileSync('dist/index.html','utf8')
assert.doesNotMatch(html,/<(?:link|script) [^>]*(?:src|href)=["'][^"']+["']>/i)
const bytes=Buffer.from(html.match(/data:application\/wasm;base64,([a-z0-9+/=]+)/i)[1],'base64')
const go=new Go()
const {instance}=await WebAssembly.instantiate(bytes,go.importObject)
void go.run(instance)
const step=command=>JSON.parse(parkStep(JSON.stringify(command)))
// Check the renderer contract without opening a browser.
const ctx=new Proxy({}, {get:()=> (...args)=>{
  for(const arg of args) if(typeof arg==='number')assert.ok(Number.isFinite(arg))
}})
const canvas={getContext:()=>ctx}
globalThis.document={createElement:()=>canvas}
const draw=court(canvas)
for (const Mode of [0,1]){
  let game=step({Start:true,Mode})
  assert.equal(game.Players.length,2+Mode*2)
  for(let frame=0;frame<20000&&game.Phase!=='over';frame++){
    if(frame%15===0||game.Phase==='ready')draw(game)
    const returning=game.Ball.Last>=2 && game.Ball.Bounced && game.Rallies<5
    game=step({Dt:.05,Hit:game.Phase!=='live'||returning})
    assert.ok(Number.isFinite(game.Ball.Z))
  }
  assert.equal(game.Phase,'over')
  assert.equal(game.Career[Mode].N,1)
  assert.ok(Math.abs(game.Score[0]-game.Score[1])>=2)
  console.log('WASM game completed',game.Score,game.Rallies,'rallies')
}

// Drive the same keyboard handlers used by the Phaser page.
const {controls}=await import('./src/components/controls.ts')
const checkbox=id=>({checked:html.match(new RegExp(`<input[^>]*id="${id}"[^>]*>`))[0].includes("checked")})
const assist=checkbox("assist"), autoHit=checkbox("autoHit"), run=checkbox("run"), dialog={open:false}
globalThis.window={addEventListener(){}}
document.querySelector=selector=>({'#assist':assist,'#autoHit':autoHit,'#run':run}[selector]??{})
document.querySelectorAll=()=>[]
const game=step({Start:true,Practice:true})
const input=controls(canvas,dialog,()=>{dialog.open=true},()=>game.Target)
const press=key=>window.onkeydown({key,preventDefault(){}})
const defaults=input.read()
assert.ok(defaults.AutoHit && defaults.Run && defaults.Manual)
press('f')
assert.equal(input.read().Manual,false)
press('f')
press('h')
run.checked=false
for(const key of ['w','d','ArrowRight','ArrowUp','2',' '])press(key)
const command=input.read()
assert.deepEqual(command,{DX:1,DY:-1,AutoHit:false,Run:false,Aim:{X:-4,Y:-17},Shot:'Dink',Manual:true,Hit:true})
const serve=step(command)
assert.equal(serve.Ball.Tx,-4)
assert.equal(serve.Ball.Ty,-17)
assert.equal(input.read().Hit,false)
for(let i=0;i<30;i++)press('ArrowDown')
assert.equal(input.read().Aim.Y,-1)
press('r')
assert.equal(input.read().Aim,undefined)
press('Escape')
press(' ')
assert.ok(dialog.open)
assert.equal(input.read().Hit,false)

const {project,unproject}=await import('./src/components/projection.ts')
assert.ok(project(10,22).x>project(10,-22).x)
for(const X of [-10,0,10]){
  for(const Y of [-22,-7,0,7,22]){
    const {x,y}=project(X,Y)
    const point=unproject(x,y)
    assert.ok(Math.hypot(point.X-X,point.Y-Y)<1e-9)
  }
}
dialog.open=false
Object.assign(canvas,{width:960,height:1080,clientWidth:480,clientHeight:540,clientLeft:2,clientTop:2,
  getBoundingClientRect:()=>({left:40,top:60})})
const target=project(-6,-18)
canvas.onpointerdown({clientX:42+target.x/2,clientY:62+target.y/2})
const {Aim}=input.read()
assert.ok(Math.hypot(Aim.X+6,Aim.Y+18)<1e-9)

press('4')
assert.equal(input.read().Shot,'Smash')
assert.match(html,/data-s="Smash"/)

press('5')
press('h')
press('Shift')
assert.equal(input.read().Shot,'Drop')
assert.equal(input.read().AutoHit,true)
assert.equal(input.read().Run,true)
window.onkeyup({key:'Shift'})
assert.equal(input.read().Run,false)
run.checked=true
assert.equal(input.read().Run,true)
press('h')
assert.equal(input.read().AutoHit,false)
for(const Mode of [0,1]){
  let frame=step({Start:true,Mode,Practice:true})
  for(let i=0;i<30000 && frame.Phase!=='over';i++){
    frame=step({Dt:.05,AutoHit:true,Shot:'Drive'})
  }
  assert.equal(frame.Phase,'over')
  console.log('Hands-free game',Mode,frame.Score,frame.Rallies)
}

const {scoreboard}=await import('./src/components/scoreboard.ts')
const fields={}
document.getElementById=id=>fields[id]??={}
const doubles=step({Start:true,Mode:1})
scoreboard(doubles)
assert.equal(new Set(['You',fields.partner.textContent,fields.name.textContent,fields.opponent.textContent]).size,4)
assert.equal(fields.partnerRank.textContent,doubles.Before.toFixed(3))
assert.equal(fields.opponentRank.textContent,doubles.Opp.toFixed(3))
assert.ok(!fields.partnerRow.hidden&&!fields.opponentRow.hidden)
scoreboard(step({Start:true,Mode:0}))
assert.ok(fields.partnerRow.hidden&&fields.opponentRow.hidden)

const records=[{R:4.3,N:12,W:7,Best:19},{R:3.4,N:8,W:3,Best:12}]
const reset=step({Start:true,ResetRatings:true,Career:records})
assert.deepEqual(reset.Career,records.map(r=>({...r,R:3,ResetAt:r.N})))
for(const Mode of [0,1]){
  scoreboard(step({Start:true,Mode,Career:reset.Career}))
  assert.equal(fields.you.textContent,'NR')
  assert.match(fields.meta.textContent,/PLACEMENT 1\/5/)
}
