import type { Story } from '../game/engine'
import { chapters, bonusTarget } from '../game/chapters.ts'

const upgrades = [
  ['Shoes', 'Court shoes · Faster movement'],
  ['Paddle', 'Carbon paddle · Harder smashes'],
  ['Reflexes', 'Reaction drills · Quicker first step'],
  ['Kit', 'Lagoon kit · Teal jersey']
] as const

export function storyBook(current: () => Story, choose: (action: string) => Promise<void>, play: () => void) {
  const book = document.querySelector<HTMLDialogElement>('#storyBook')!
  const button = document.querySelector<HTMLButtonElement>('#story')!
  function show() {
    const s = current()
    const chapter = chapters[s.Chapter]
    const recruit = s.Chapter === 2 && !s.Partner
    const doubles = chapter?.[2].includes(' & ')
    const partner = s.Partner === 'Mika' ? 'Mika' : 'Tess'
    book.innerHTML = `
      <div class="eyebrow">ROAD TO PRO · ${s.Chapter} / ${chapters.length} WON · ${s.Coins} COINS</div>
      <progress max="${chapters.length}" value="${s.Chapter}" aria-label="Chapters won"></progress>
      ${chapter ? `
        <h2>${chapter[0]}</h2>
        <b>${chapter[1]} · ${doubles ? 'Doubles' : 'Singles'}</b>
        <p><strong>vs ${chapter[2]}</strong></p><p>${chapter[3]}</p>
        ${recruit ? '<button data-choice="Mika">Mika · Attack with drives</button><button data-choice="Tess">Tess · Set up dinks</button>' : `
          ${doubles ? '<p>Partner · ' + partner + '</p>' : ''}
          <p>Move manually with WASD or the touch pad. Win to advance and earn 100 coins. Win with a rally of ${bonusTarget(s.Chapter)}+ shots for 50 extra.</p>
          <button id="playChapter">Play chapter ${s.Chapter + 1}</button>`}
        <details><summary>Gear & training · 100 coins each</summary>
          ${upgrades.map(([key, label]) => `<button data-choice="${key.toLowerCase()}" ${s[key] || s.Coins < 100 ? 'disabled' : ''}>${s[key] ? '✓ ' : ''}${label}</button>`).join('')}
        </details>` : `
        <h2>World champion</h2>
        <p>Back at Maple Park, you and ${partner} sign the doubles cup. Vega takes your hand. You let the last bus go and walk home together.</p>
        <p>Auto footwork unlocked for ranked and practice. Toggle it with F or the checkbox.</p>
        <p>${s.Chapter} wins · ${s.Losses} losses · ${s.Bonuses} rally bonuses</p>`}
      <button id="leaveStory">Main menu</button>`
    if (!book.open) book.showModal()
  }
  button.onclick = show
  book.onclick = async event => {
    const item = event.target
    if (!(item instanceof HTMLButtonElement)) return
    if (item.dataset.choice) {
      await choose(item.dataset.choice)
      show()
    } else {
      book.close()
      if (item.id === 'playChapter') play()
    }
  }
  return show
}

export function showComic(dialog: HTMLDialogElement, chapter: number) {
  const [title, , , , vega, reply] = chapters[chapter]
  dialog.querySelector('h2')!.textContent = `${chapter + 1} / ${chapters.length} · ${title}`
  dialog.querySelector('#vegaLine')!.textContent = vega
  dialog.querySelector('#reply')!.textContent = reply
  dialog.showModal()
}
