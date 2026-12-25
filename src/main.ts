import { play } from './pages/match'
play().catch(error => {
  document.getElementById('message')!.textContent = 'Could not start the game. Open the built dist/index.html in a WebAssembly-enabled browser.'
  console.error(error)
})
