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
