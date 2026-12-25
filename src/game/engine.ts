import type { EffectName } from './effects'
import '../../generated/wasm_exec.js'
import binary from '../../generated/game.wasm?url&inline'

export interface Point { X: number; Y: number }
export interface Player extends Point {
  Lift: number; ServeWrist: number; Feet: (Point & { Down: boolean })[]
  I: number; Team: number; Sign: number; Swing: number; Clear: boolean
  HitX: number; HitY: number; HitZ: number
}
export interface Rank { R: number; N: number; W: number; Best: number; ResetAt: number }
export type Career = [Rank, Rank]
export interface Story {
  Chapter: number; Losses: number; Coins: number; Bonuses: number; Partner: string
  Shoes: boolean; Paddle: boolean; Reflexes: boolean; Kit: boolean
}
export interface Frame {
  Story?: Story
  Sounds?: EffectName[]
  Career: Career
  Mode: number
  CanSmash: boolean
  CanHit: boolean
  Press: number
  Ranked: boolean
  Opp: number; Before: number; Names: [string, string, string, string]
  Released: boolean; DropServe: boolean; ServeReady: boolean
  Phase: 'settling' | 'ready' | 'live' | 'between' | 'over'
  Message: string; Score: [number, number]
  Server: number; Team: number; Side: number
  Players: Player[]; Target: Point
  Ball: Point & { Smash: boolean; Z: number; Tx: number; Ty: number; Last: number; Shots: number; Chaser: number; Bounced: boolean }
  Rallies: number; Best: number; Faults: number
}
export interface Command {
  Story?: Story
  ResetRatings?: boolean
  Start?: boolean; Mode?: number; Practice?: boolean; Career?: Career
  DropServe?: boolean; Jump?: boolean; AutoHit?: boolean; Run?: boolean; Hit?: boolean; Manual?: boolean; Shot?: string; Aim?: Point; DX?: number; DY?: number; Dt?: number
}
declare const Go: new () => { importObject: WebAssembly.Imports; run(instance: WebAssembly.Instance): Promise<void> }
declare function parkStep(command: string): string

export async function loadEngine() {
  const go = new Go()
  const bytes = await (await fetch(binary)).arrayBuffer()
  const { instance } = await WebAssembly.instantiate(bytes, go.importObject)
  void go.run(instance)
  return (command: Command): Frame => JSON.parse(parkStep(JSON.stringify(command)))
}
