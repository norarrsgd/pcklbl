import { play } from './pages/match'
play().catch(error => {
  document.getElementById('record')!.textContent = 'Could not start the game. Check the game server and reload in a WebAssembly-enabled browser.'
  console.error(error)
})
