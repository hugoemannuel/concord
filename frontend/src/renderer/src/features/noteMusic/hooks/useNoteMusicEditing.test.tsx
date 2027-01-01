import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'

vi.mock('../../call/lib/voiceOutput', () => ({ routeElementToOutput: vi.fn() }))

import { useNoteMusicEditing, type NoteMusicEditing } from './useNoteMusicEditing'

it('abre com o texto da nota, sem música e sem dar para salvar', async () => {
  let editing!: NoteMusicEditing
  const target = { text: 'oi', save: vi.fn(async () => {}), remove: vi.fn(async () => {}) }
  function Probe(): null {
    editing = useNoteMusicEditing(target, vi.fn())
    return null
  }
  renderToStaticMarkup(<Probe />)
  expect(editing).toMatchObject({ text: 'oi', song: null, titleError: null, textError: null, step: null, previewing: false, canSave: false })
  // Sem arquivo, mexer no trecho, ouvir e salvar não fazem nada.
  editing.move({ startMs: 1 })
  editing.preview()
  await editing.save()
  expect(target.save).not.toHaveBeenCalled()
})
