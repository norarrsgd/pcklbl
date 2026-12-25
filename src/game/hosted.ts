import type { Frame } from './engine'
import type { Profile } from './storage'

async function request<T>(path: string, body?: object): Promise<T> {
  const response = await fetch('/api/profiles' + path, {
    signal: AbortSignal.timeout(10000),
    ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  })
  if (!response.ok) throw Error((await response.text()).trim())
  return response.json()
}

export async function hostedProfiles() {
  const players = await request<Profile[]>('')
  const profiles = new Map(players.map(p => [p.name, p]))
  return {
    profiles, available: true,
    async create(name: string) {
      const player = await request<Profile>('', { name })
      profiles.set(player.name, player)
      return player
    },
    async save(player: Profile, _career: Profile['career'], game?: Frame, choice?: string) {
      const path = '/' + player.id + (choice || game?.Story ? '/story' : game ? '/matches' : '/ratings/reset')
      const body = game ? { chapter: game.Story?.Chapter, mode: game.Mode, score: game.Score, opp: game.Opp, best: game.Best } : { choice }
      Object.assign(player, await request<Profile>(path, { ...body, revision: player.revision }))
    }
  }
}
