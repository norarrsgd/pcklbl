import type { Story } from '../game/engine'

const chapters = [
  ['First Serve', 'Maple Park', 'Coach Sol', 'The last bus leaves in an hour. Beat me before then and I’ll put your name on the ladder. Let the return bounce before you rush the net.'],
  ['Local Hero', 'Community courts', 'Mika', 'Sol put you straight into my spot. Fair enough. Show me you can cover both corners and I’ll introduce you to the league.'],
  ['Finding Chemistry', 'Doubles league', 'Coach Sol', 'Inez and Rafa have played together for years. Pick a partner for the season. Whoever you choose stays with you through nationals.'],
  ['The Rival', 'City final', 'Vega', 'That trophy has my name on it three years running. I’ve left you a little room on the bottom. Try a drop if you can get past my serve.'],
  ['Going Regional', 'Harbor Open', 'Coach Sol', 'That city win got us a van and two nights at a motel. Jules and Remy are waiting on court three. Keep the ball low and move up together.'],
  ['Breaking Through', 'National qualifier', 'Vega', 'Kai and I need one more win for a tour card. You and your partner need it too. No more room for both of us.'],
  ['Road to Pro', 'Tour championship', 'Vega', 'I got in through the singles draw. You took the long way. Remember that little space on the trophy? Let’s see who fills it.']
]
const upgrades = [
  ['Shoes', 'Court shoes · Faster movement'],
  ['Paddle', 'Carbon paddle · Harder smashes'],
  ['Reflexes', 'Reaction drills · Quicker auto footwork'],
  ['Kit', 'Lagoon kit · Teal jersey']
] as const

export function storyBook(current: () => Story, choose: (action: string) => Promise<void>, play: () => void) {
  const book = document.querySelector<HTMLDialogElement>('#storyBook')!
  const button = document.querySelector<HTMLButtonElement>('#story')!
  function show() {
    const s = current()
    const chapter = chapters[s.Chapter]
    const recruit = s.Chapter === 2 && !s.Partner
    const doubles = s.Chapter === 2 || s.Chapter === 4 || s.Chapter === 5
    const partner = s.Partner === 'Mika' ? 'Mika' : 'Tess'
    book.innerHTML = `
      <div class="eyebrow">ROAD TO PRO · ${s.Chapter} / 7 WON · ${s.Coins} COINS</div>
      <progress max="7" value="${s.Chapter}" aria-label="Chapters won"></progress>
      ${chapter ? `
        <h2>${chapter[0]}</h2>
        <b>${chapter[1]} · ${doubles ? 'Doubles' : 'Singles'}</b>
        <p><strong>${chapter[2]}</strong> “${chapter[3]}”</p>
        ${recruit ? '<button data-choice="Mika">Mika · Attack with drives</button><button data-choice="Tess">Tess · Set up dinks</button>' : `
          ${doubles ? '<p>Partner · ' + partner + '</p>' : ''}
          <p>Win to advance and earn 100 coins. Win with a rally of ${6 + 2*s.Chapter}+ shots for 50 extra.</p>
          <button id="playChapter">Play chapter ${s.Chapter + 1}</button>`}
        <details><summary>Gear & training · 100 coins each</summary>
          ${upgrades.map(([key, label]) => `<button data-choice="${key.toLowerCase()}" ${s[key] || s.Coins < 100 ? 'disabled' : ''}>${s[key] ? '✓ ' : ''}${label}</button>`).join('')}
        </details>` : `
        <h2>Tour champion</h2>
        <p>Back at Maple Park, Sol hands you a marker. The new trophy has room for one more name. You write ${partner} beside yours.</p>
        <p>7 wins · ${s.Losses} losses · ${s.Bonuses} rally bonuses</p>`}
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
