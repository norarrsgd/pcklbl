import type { Career, Story } from './engine'

export interface Profile {
  story?: Story
  id?: number
  revision?: number
  name: string
  career: Career
}

function valid(value: unknown): value is Career {
  return Array.isArray(value) && value.length === 2 && value.every(r => r && Number.isFinite(r.R) && r.R >= 2 && r.R <= 8 &&
    [r.N, r.W, r.Best, r.ResetAt ?? 0].every(v => Number.isInteger(v) && v >= 0 && v < 2147483647) && r.W <= r.N)
}

const key = (name: string) => 'player:' + name.normalize('NFKC').toLowerCase()

export async function openProfiles() {
  let db: IDBDatabase | undefined
  const profiles = new Map<string, Profile>()
  let legacy: unknown
  try {
    db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('pcklbl', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('saves')
      request.onsuccess = () => resolve(request.result)
      request.onerror = request.onblocked = () => reject()
    })
    const request = db.transaction('saves').objectStore('saves').getAll()
    const saved = await new Promise<unknown[]>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject()
    })
    for (const item of saved) {
      if (valid(item)) legacy = item
      else if (item && typeof item === 'object' && 'name' in item && typeof item.name === 'string' &&
        'career' in item && valid(item.career)) {
        profiles.set(key(item.name), { name: item.name, career: item.career })
      }
    }
  } catch { db = undefined }
  if (!legacy) {
    try {
      legacy = JSON.parse(localStorage.getItem('park-v1') || '[]').map((r: Record<string, number>) =>
        ({ R: r.r, N: r.n, W: r.w, Best: r.best }))
    } catch { /* Local files can disable storage. */ }
  }
  const legacyName = 'Dev Testing'
  const oldKey = key('Player 1')
  const previous = profiles.get(oldKey)
  let renamePending = false
  if (valid(legacy) && !profiles.has(key(legacyName))) {
    renamePending = !!previous
    const career = previous?.career ?? legacy
    for (const rank of career) rank.ResetAt ??= 0
    profiles.delete(oldKey)
    profiles.set(key(legacyName), { name: legacyName, career })
  }

  async function write(profile: Profile, create: boolean) {
    if (!db) return
    const tx = db.transaction('saves', 'readwrite')
    const saves = tx.objectStore('saves')
    const rename = renamePending && profile.name === legacyName
    if (create || rename) saves.add(profile, key(profile.name))
    else {
      saves.put(profile, key(profile.name))
    }
    if (rename) saves.delete(oldKey)
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
    })
    if (rename) renamePending = false
  }

  return {
    profiles, available: !!db,
    async create(raw: string) {
      const name = raw.trim().replace(/\s+/g, ' ')
      if (!name || name.length > 24) throw Error('Enter a name with 1–24 characters.')
      if (profiles.has(key(name))) throw Error('That player already exists.')
      const profile: Profile = { name, career: [
        { R: 3, N: 0, W: 0, Best: 0, ResetAt: 0 },
        { R: 3, N: 0, W: 0, Best: 0, ResetAt: 0 }
      ] }
      await write(profile, true)
      profiles.set(key(name), profile)
      return profile
    },
    async save(profile: Profile, career: Career) {
      profile.career = career
      await write(profile, false)
    }
  }
}
