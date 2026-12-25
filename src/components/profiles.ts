import type { openProfiles, Profile } from '../game/storage'

export function playerPicker(store: Awaited<ReturnType<typeof openProfiles>>, select: (profile: Profile) => boolean) {
  const picker = document.querySelector<HTMLSelectElement>('#player')!
  const add = document.querySelector<HTMLButtonElement>('#addPlayer')!
  const dialog = document.querySelector<HTMLDialogElement>('#createPlayer')!
  const form = dialog.querySelector('form')!
  const name = dialog.querySelector<HTMLInputElement>('#nickname')!
  const error = document.getElementById('playerError')!
  const status = document.getElementById('saveStatus')!
  const players = [...store.profiles.values()]
  for (const player of players) picker.add(new Option(player.name, player.name))
  picker.options[0].disabled = true
  picker.disabled = !players.length
  add.disabled = false
  document.getElementById('players')!.hidden = false
  if (!store.available) status.textContent = 'Storage unavailable. Profiles last only for this session.'

  let current = ''
  function choose(player: Profile) {
    if (select(player)) {
      current = player.name
      document.getElementById('playerName')!.textContent = current
    }
    picker.value = current
  }
  picker.onchange = () => {
    const selected = players.find(player => player.name === picker.value)
    if (selected) choose(selected)
  }
  add.onclick = () => {
    form.reset()
    error.textContent = ''
    dialog.showModal()
    name.focus()
  }
  dialog.querySelector<HTMLButtonElement>('#cancelPlayer')!.onclick = () => dialog.close()
  form.onsubmit = async event => {
    event.preventDefault()
    const submit = form.querySelector<HTMLButtonElement>('[type=submit]')!
    if (submit.disabled) return
    submit.disabled = true
    try {
      const player = await store.create(name.value)
      players.push(player)
      picker.add(new Option(player.name, player.name))
      picker.disabled = false
      if (dialog.open) {
        dialog.close()
        choose(player)
      }
    } catch (e) {
      error.textContent = e instanceof Error ? e.message : 'Could not save this profile.'
    } finally {
      submit.disabled = false
    }
  }
}
