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
globalThis.Path2D=class {constructor(path){assert.ok(path.startsWith("M"))}}
const ctx=new Proxy({}, {get:(_,method)=> (...args)=>{
  if(method==="createLinearGradient"||method==="createRadialGradient")return {addColorStop(){}}
  if(method==='ellipse')assert.ok(args[2]>=0&&args[3]>=0,'Canvas rejects negative ellipse radii')
  for(const arg of args) if(typeof arg==='number')assert.ok(Number.isFinite(arg))
}})
const canvas={getContext:()=>ctx}
globalThis.document={createElement:()=>canvas}
const draw=court(canvas)
// Exercise both camera directions at contact, mid-swing and follow-through.
const poses=step({Start:true,Mode:1})
for(const [side,HitZ] of [[2,2],[-2,3],[0,1],[1,8]]){
  for(const Swing of [.25,.09,.01]){
    for(const player of poses.Players){
      Object.assign(player,{Swing,HitX:side*player.Sign,HitY:0,HitZ})
    }
    draw(poses)
  }
}
// A missed smash can cross the camera plane before its second bounce.
const smash=step({Start:true,Practice:true})
smash.Phase='live'
Object.assign(smash.Ball,{Last:2,Shots:14,Smash:true,Bounced:true,Z:3})
for(const Y of [30,71,73,72,81]){
  smash.Ball.Y=Y
  draw(smash)
}
for (const Mode of [0,1]){
  let game=step({Start:true,Mode})
  assert.equal(game.Players.length,2+Mode*2)
  for(let frame=0;frame<20000&&game.Phase!=='over';frame++){
    if(frame%15===0||game.Phase==='ready')draw(game)
    const returning=game.Ball.Last>=2 && game.Ball.Bounced && game.Rallies<5
    game=step({Dt:.05,Hit:game.Phase==='between'||game.Phase==='ready'&&(!game.Released||game.ServeReady)||returning})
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
const dropServe=checkbox('dropServe')
const assist=checkbox("assist"), autoHit=checkbox("autoHit"), run=checkbox("run"), dialog={open:false}
globalThis.window={addEventListener(){}}
const pad = {setPointerCapture(){}, getBoundingClientRect:()=>({left:0,top:0,width:100,height:100})}
assert.match(html, /<dialog id="comic"/)
const comic = {open:false}
document.querySelector=selector=>({'#comic':comic,'#movePad':pad,'#dropServe':dropServe,'#assist':assist,'#autoHit':autoHit,'#run':run}[selector]??{})
document.querySelectorAll=()=>[]
const game=step({Start:true,Practice:true})
const input=controls(canvas,dialog,()=>{dialog.open=true},()=>game.Target)
const press=key=>window.onkeydown({key,preventDefault(){}})
const defaults=input.read()
assert.ok(defaults.AutoHit && defaults.Run && defaults.Manual)
for (const progress of [undefined, {Chapter:7}, {Chapter:29}]) {
  input.footwork({story:progress})
  press('f')
  assert.ok(assist.disabled && !assist.checked && input.read().Manual)
  assist.checked = true
  assert.ok(input.read().Manual)
}
input.footwork({story:{Chapter:30}}, true)
assert.ok(assist.disabled && !assist.checked)
input.footwork({story:{Chapter:30}})
press('f')
assert.equal(input.read().Manual,false)
input.footwork({story:{Chapter:30}}) // A different champion opts in separately.
assert.ok(input.read().Manual && !assist.checked)
press('f')
input.footwork({story:{Chapter:0}})
assert.ok(input.read().Manual && !assist.checked)
pad.onpointerdown({pointerId:1,clientX:50,clientY:0})
assert.equal(input.read().DY,-1)
pad.onlostpointercapture({pointerId:1})
assert.equal(input.read().DY,0)
comic.open = true
press(' ')
assert.equal(input.read().Hit,false)
comic.open = false
press('h')
run.checked=false
for(const key of ['w','d','ArrowRight','ArrowUp','2',' '])press(key)
const command=input.read()
assert.deepEqual(command,{DX:1,DY:-1,DropServe:false,Jump:false,AutoHit:false,Run:false,Aim:{X:-4,Y:-17},Shot:'Dink',Manual:true,Hit:true})
let serve=step(command)
assert.ok(serve.Released && !serve.ServeReady)
for(let i=0; i<15&&!serve.ServeReady;i++)serve=step({Dt:.05})
assert.ok(serve.ServeReady)
serve=step({Hit:true})
assert.equal(serve.Ball.Shots,1)
assert.equal(serve.Ball.Tx,-4)
assert.equal(serve.Ball.Ty,-17)
input.afterStep(game,serve)
const afterServe=input.read(.05)
assert.equal(afterServe.Aim,undefined)
assert.equal(afterServe.Shot,'Dink')
assert.equal(afterServe.DX,1)
assert.deepEqual(step(afterServe).Target,{X:6,Y:-5})
assert.equal(input.read().Hit,false)
const release=key=>window.onkeyup({key})
release('ArrowRight')
release('ArrowUp')
press('ArrowDown')
for(let i=0;i<30;i++)input.read(1/60)
assert.equal(input.read().Aim.Y,-1)
release('ArrowDown')
for(const fps of [30,60,120]){
  press('r')
  press('ArrowRight')
  window.onkeydown({key:'ArrowRight',repeat:true,preventDefault(){}})
  assert.equal(input.read().Aim.X,-4)
  for(let i=0;i<fps/5;i++)input.read(1/fps)
  release('ArrowRight')
  assert.ok(Math.abs(input.read(.05).Aim.X-2.16)<1e-8)
}
press('r')
assert.equal(input.read().Aim,undefined)
press('Escape')
press(' ')
assert.ok(dialog.open)
assert.equal(input.read().Hit,false)

const {project,unproject,courtWidth,courtHeight}=await import('./src/components/projection.ts')
assert.ok(project(10,22).x>project(10,-22).x)
for(const X of [-10,0,10]){
  for(const Y of [-22,-7,0,7,22]){
    const {x,y}=project(X,Y)
    const point=unproject(x,y)
    assert.ok(Math.hypot(point.X-X,point.Y-Y)<1e-9)
  }
}
dialog.open=false
Object.assign(canvas,{width:1280,height:1080,clientWidth:640,clientHeight:540,clientLeft:2,clientTop:2,
  getBoundingClientRect:()=>({left:40,top:60})})
const target=project(-6,-18)
canvas.onpointerdown({clientX:42+target.x/2,clientY:62+target.y/2})
const {Aim}=input.read()
assert.ok(Math.hypot(Aim.X+6,Aim.Y+18)<1e-9)
input.afterStep(serve,{Ball:{Last:2,Shots:2}})
assert.deepEqual(input.read().Aim,Aim)
input.afterStep({Ball:{Shots:2}},{Ball:{Last:0,Shots:3}})
assert.equal(input.read().Aim,undefined)

press('e')
press('b')
assert.ok(input.read().Jump)
assert.ok(!input.read().Jump && input.read().DropServe)
press('b')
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

// A gravity drop is separate from a rally Drop. The service bounce is consumed on contact.
let dropped=step({Start:true,Practice:true,DropServe:true,Hit:true})
for(let i=0;i<60&&!dropped.ServeReady;i++)dropped=step({Dt:1/60})
assert.ok(dropped.Ball.Bounced && dropped.ServeReady)
draw(dropped)
dropped=step({Hit:true})
assert.equal(dropped.Ball.Shots,1)
assert.equal(dropped.Ball.Bounced,false)
const airborne=step({Jump:true,DX:1,DY:-1,Dt:.04})
assert.ok(airborne.Players[0].Lift>0 && airborne.Players[0].Feet.every(f=>!f.Down))
draw(airborne)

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

const {mainMenu}=await import('./src/pages/home.ts')
assert.match(html,/<div id="match" hidden>/)
const format={value:'0',focus(){}}
const form={querySelector:()=>format,querySelectorAll:()=>[]}
const resume={hidden:true,focus(){}}
document.querySelector=selector=>selector==='#setup'?form:resume
const starts=[]
let resets=0
const menu=mainMenu(()=>reset.Career,(mode,practice)=>starts.push([mode,practice]),()=>resets++)
assert.ok(menu.visible)
assert.deepEqual(starts,[])
for(const mode of [0,1]){
  format.value=String(mode)
  form.onchange()
  for(const id of ['ranked','practice']){
    const count=starts.length
    form.onsubmit({preventDefault(){},submitter:{id}})
    assert.deepEqual(starts[count],[mode,id==='practice'])
    assert.ok(!menu.visible&&!fields.match.hidden)
    menu.show(true)
    assert.ok(menu.visible&&fields.match.hidden&&!resume.hidden)
    resume.onclick()
    assert.equal(starts.length,count+1)
    assert.ok(!menu.visible)
    menu.show(false)
    assert.ok(resume.hidden)
  }
}

// Resetting from the menu asks first and drops the paused match.
menu.show(true)
globalThis.confirm=()=>false
fields.resetRatings.onclick()
assert.ok(resets===0&&!resume.hidden)
globalThis.confirm=()=>true
fields.resetRatings.onclick()
assert.ok(resets===1&&resume.hidden)

// Storage contract with a legacy career and two family profiles.
const {openProfiles}=await import('./src/game/storage.ts')
const saves=new Map([['career',records]])
globalThis.indexedDB={open(){
  const request={result:{transaction(){
    const transaction={objectStore:()=>({
      getAll(){
        const read={result:structuredClone([...saves.values()])}
        queueMicrotask(()=>read.onsuccess())
        return read
      },
      add(value,key){assert.ok(!saves.has(key));this.put(value,key)},
      delete(key){saves.delete(key)},
      put(value,key){saves.set(key,structuredClone(value));queueMicrotask(()=>transaction.oncomplete())}
    })}
    return transaction
  }}}
  queueMicrotask(()=>request.onsuccess())
  return request
}}
const profiles=await openProfiles()
assert.equal(profiles.profiles.get('player:dev testing').career[0].ResetAt,0)
saves.set('player:player 1',{name:'Player 1',career:reset.Career})
const migrated=await openProfiles()
const dev=migrated.profiles.get('player:dev testing')
assert.deepEqual(dev.career,reset.Career)
await migrated.save(dev,dev.career)
assert.equal((await openProfiles()).profiles.size,1)
await assert.rejects(profiles.create('   '))
const first=await profiles.create('  Ace  ')
const second=await profiles.create('Sam')
await assert.rejects(profiles.create('ACE'))
assert.equal(first.name,'Ace')
assert.equal(second.career[1].N,0)
await profiles.save(first,reset.Career)
await profiles.save(second,records)
const loaded=await openProfiles()
assert.deepEqual(loaded.profiles.get('player:ace').career,reset.Career)
assert.deepEqual(loaded.profiles.get('player:sam').career,records)
assert.equal(loaded.profiles.size,3)
assert.deepEqual(saves.get('career'),records)
menu.show(true)
globalThis.confirm=()=>false
assert.equal(menu.changePlayer(),false)
assert.equal(resume.hidden,false)
globalThis.confirm=()=>true
assert.equal(menu.changePlayer(),true)
assert.equal(resume.hidden,true)

const {playerPicker}=await import('./src/components/profiles.ts')
const buttons=[{disabled:true},{disabled:true}]
form.querySelectorAll=()=>buttons
let active
const lobby=mainMenu(()=>active?.career,()=>assert.fail('unexpected match'),()=>assert.fail('unexpected reset'))
assert.ok(buttons.every(button=>button.disabled))
const picker={options:[{}],add(option){this.options.push(option)}}
const add={}, nickname={value:'Robby',focus(){}}
const createForm={reset(){},querySelector:()=>({disabled:false})}
const createDialog={
  querySelector:selector=>selector==='form'?createForm:selector==='#nickname'?nickname:{},
  showModal(){this.open=true},close(){this.open=false}
}
globalThis.Option=class {constructor(text,value){this.text=text;this.value=value}}
document.querySelector=selector=>({'#player':picker,'#addPlayer':add,'#createPlayer':createDialog}[selector])
playerPicker(loaded,profile=>{active=profile;lobby.record();return true})
add.onclick()
await createForm.onsubmit({preventDefault(){}})
assert.equal(active.name,'Robby')
assert.equal(fields.playerName.textContent,'Robby')
assert.ok(buttons.every(button=>!button.disabled))
picker.value='Sam'
picker.onchange()
assert.equal(active.name,'Sam')
assert.equal(fields.playerName.textContent,'Sam')

assert.match(html,new RegExp('canvas width="'+courtWidth+'" height="'+courtHeight+'"'))
for(let y=-27;y<=27;y++){
  for(let x=-10;x<=10;x++){
    const pixel=project(x,y)
    assert.ok(pixel.x>courtWidth*.062 && pixel.x<courtWidth*.938)
    assert.ok(pixel.y>0 && pixel.y<courtHeight)
    const back=unproject(pixel.x,pixel.y)
    assert.ok(Math.hypot(back.X-x,back.Y-y)<1e-8)
  }
}
const rally=step({Start:true,Mode:1,Practice:true})
rally.Phase='live'
for(let i=0;i<16;i++){
  rally.Ball.Last=i%4
  rally.Ball.Smash=i<8
  for(const p of rally.Players){
    p.X+=.25
    p.Swing=(16-i)/64
  }
  draw(rally)
}

// Both sidelines must leave room for an ATP at the kitchen.
for(const side of [-1,1]){
  for(let y=0;y<=7;y++){
    const {x,scale}=project(15*side,y)
    assert.ok(x-65*scale>0&&x+65*scale<courtWidth)
  }
}

// Verify the offline effects and playback without an audio device.
const {courtAudio}=await import('./src/game/audio.ts')
const sound=checkbox('sound')
const played=[]
let created=0
globalThis.AudioContext=class {
  sampleRate=48000
  state='running'
  createBuffer(_,size) {
    created++
    const samples=new Float32Array(size)
    return {getChannelData:()=>samples}
  }
  createBufferSource() {
    return {connect(){},start(){played.push(this.buffer.getChannelData(0))}}
  }
}
const audio=courtAudio(sound)
assert.equal(created,0)
audio.enable()
assert.deepEqual(serve.Sounds,['hit'])
audio.play([...serve.Sounds,'dink','smash','bounce','net'])
assert.equal(new Set(played).size,5)
for(const samples of played){
  assert.ok(samples.length<=48000*.35)
  const peak=samples.reduce((p,v)=>Math.max(p,Math.abs(v)),0)
  assert.ok(peak>.05 && peak<=.75)
  assert.ok(samples[0]===0 && samples.at(-1)===0)
}
sound.checked=false
sound.onchange()
audio.play(['hit'])
assert.equal(played.length,5)
sound.checked=true
sound.onchange()
audio.play(['hit'])
assert.equal(played[5],played[0])
assert.equal(created,5)

// Drive campaign navigation without a browser.
const { storyBook, showComic } = await import('./src/pages/story.ts')
const { showCareer } = await import('./src/pages/career.ts')
const book = { showModal(){ this.open = true }, close(){ this.open = false } }
const storyButton = {}
document.querySelector = id => id === '#storyBook' ? book : storyButton
const campaign = { Chapter: 2, Coins: 200, Partner: '' }
let startedChapter = false
globalThis.HTMLButtonElement = class { constructor(id, choice){ this.id = id; this.dataset = { choice } } }
const showStory = storyBook(() => campaign, async choice => { campaign.Partner = choice }, () => { startedChapter = true })
storyButton.onclick()
assert.match(book.innerHTML, /Finding Chemistry/)
assert.doesNotMatch(book.innerHTML, /playChapter/)
await book.onclick({target:new HTMLButtonElement('', 'Mika')})
assert.match(book.innerHTML, /Partner · Mika/)
await book.onclick({target:new HTMLButtonElement('playChapter')})
assert.ok(startedChapter && !book.open)
const article = {}, closeButton = {}
const dialogStub = {querySelector:id => id === 'article' ? article : closeButton, showModal(){}}
showCareer(dialogStub, { Story: campaign, Score: [11, 8], Phase: 'over', Best: 12 }, true)
assert.match(article.innerHTML, /150 coins/)
assert.doesNotMatch(article.innerHTML, /data-mode/)
campaign.Chapter = 7
showStory()
assert.match(book.innerHTML, /7 \/ 30 WON/)
assert.match(book.innerHTML, /Play chapter 8/)
const lines = {}
for (let chapter = 0; chapter < 30; chapter++) {
  showComic({querySelector: id => lines[id] ??= {}, showModal(){}}, chapter)
  assert.ok(lines['#vegaLine'].textContent && lines['#reply'].textContent)
}
campaign.Chapter = 30
showStory()
assert.match(book.innerHTML, /World champion/)
assert.match(book.innerHTML, /Auto footwork unlocked/)
assert.doesNotMatch(book.innerHTML, /playChapter/)
