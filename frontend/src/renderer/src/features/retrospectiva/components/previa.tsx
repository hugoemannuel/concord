// Prévia em desenvolvimento (retrospectiva-previa.html), fora de todo build.
import { createRoot } from 'react-dom/client'
import '../../../assets/main.css'
import ToastContainer from '../../../shared/ui/ToastContainer'
import type { RetroStory } from '../api/retrospectiva'
import { MUITO, ONTEM, POUCO } from '../lib/fakeStories'
import Historia from './Historia'
import RetrospectivaAnnouncement from './RetrospectivaAnnouncement'
import { useRetrospectivaStore } from '../store/retrospectivaStore'

const params = new URLSearchParams(location.search)
const people: Record<string, RetroStory> = { muito: MUITO, pouco: POUCO, ontem: ONTEM }
const base = people[params.get('quem') ?? 'muito'] ?? MUITO
const key = params.get('titulo')
const hour = params.get('hora')
const story: RetroStory = {
  ...base,
  title: key ? { ...base.title, key, name: params.get('nome') ?? base.title.name } : base.title,
  hours: hour && base.hours ? { ...base.hours, favorite: Number(hour) } : base.hours
}

useRetrospectivaStore.setState({ year: 2026 })
const close = (): void => location.reload()

createRoot(document.getElementById('root')!).render(
  <>
    {params.has('anuncio') ? (
      <RetrospectivaAnnouncement onClose={close} onOpen={close} />
    ) : (
      <Historia story={story} year={2026} start={Number(params.get('tela') ?? 1) - 1} onClose={close} />
    )}
    <ToastContainer />
  </>
)
