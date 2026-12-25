import type { Career } from './engine'

function valid(value: unknown): value is Career {
  return Array.isArray(value) && value.length === 2 && value.every(r => r && Number.isFinite(r.R) && r.R >= 2 && r.R <= 8 &&
    [r.N, r.W, r.Best, r.ResetAt ?? 0].every(v => Number.isInteger(v) && v >= 0 && v < 2147483647) && r.W <= r.N)
}
export async function openCareer() {
  let db: IDBDatabase | undefined
  let career: Career | undefined
  try {
    db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('pcklbl', 1)
      request.onupgradeneeded = () => request.result.createObjectStore('saves')
      request.onsuccess = () => resolve(request.result)
      request.onerror = request.onblocked = () => reject()
    })
    const request = db.transaction('saves').objectStore('saves').get('career')
    const saved = await new Promise<unknown>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject()
    })
    if (valid(saved)) career = saved
  } catch { db = undefined }
  if (!career) {
    try {
      const legacy = JSON.parse(localStorage.getItem('park-v1') || '[]').map((r: Record<string, number>) =>
        ({ R: r.r, N: r.n, W: r.w, Best: r.best }))
      if (valid(legacy)) career = legacy
    } catch {/* Local files can disable storage. */ }
  }
  return {
    career, available: !!db, async save(value: Career) {
      if (!db) return
      const tx = db.transaction('saves', 'readwrite')
      tx.objectStore('saves').put(value, 'career')
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve()
        tx.onabort = () => reject()
      })
    }
  }
}
