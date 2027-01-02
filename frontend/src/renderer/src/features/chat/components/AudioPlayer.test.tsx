import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import type { Attachment } from '../api/messages'

const h = vi.hoisted(() => ({ media: { src: null as string | null, failed: false, onError: () => {} } }))
vi.mock('../hooks/useMediaSrc', () => ({ useMediaSrc: () => h.media }))

import AudioPlayer from './AudioPlayer'

const audio = { id: 'a1', filename: 'gravacao.webm', duration_ms: 7_000 } as Attachment
const html = (): string => renderToStaticMarkup(<AudioPlayer attachment={audio} />)

it('mostra o tempo sem baixar nada; arquivo que falhou fica indisponível', () => {
  expect(html()).toContain('0:00 / 0:07')
  expect(html()).toContain('preload="none"')
  expect(html()).toContain('aria-label="Tocar"')
  h.media.failed = true
  expect(html()).toContain('Indisponível')
})
