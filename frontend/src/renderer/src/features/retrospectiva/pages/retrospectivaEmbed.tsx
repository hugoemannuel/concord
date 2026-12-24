// Ponto de entrada da Retrospectiva no app Android (docs/adr/0133), empacotado por scripts/build-retrospectiva.mjs.
import { createRoot } from 'react-dom/client'
import ToastContainer from '../../../shared/ui/ToastContainer'
import Historia from '../components/Historia'
import { closeEmbed } from '../lib/embedHost'
import '../components/embed.css'

const request = window.__RETRO__
if (request) {
  const root = document.documentElement.style
  root.setProperty('--app-top', `${request.insets.top}px`)
  root.setProperty('--app-bottom', `${request.insets.bottom}px`)
  createRoot(document.getElementById('root')!).render(
    <>
      <Historia story={request.story} year={request.year} onClose={closeEmbed} />
      <ToastContainer />
    </>
  )
}
