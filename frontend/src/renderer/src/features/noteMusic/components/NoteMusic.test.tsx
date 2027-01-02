import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// No render de servidor o zustand devolve o estado inicial, e o Modal usa portal: cada teste escolhe o estado.
const h = vi.hoisted(() => ({ playing: null as string | null, target: null as unknown, editing: {} as Record<string, unknown> }))
vi.mock('../store/noteMusicPlayerStore', () => ({
  useNoteMusicPlayer: (pick: (s: { playing: string | null }) => unknown) => pick({ playing: h.playing })
}))
vi.mock('../store/noteMusicEditorStore', () => ({
  useNoteMusicEditor: (pick: (s: { target: unknown; close: () => void }) => unknown) => pick({ target: h.target, close: () => {} })
}))
vi.mock('../hooks/useNoteMusicEditing', () => ({ useNoteMusicEditing: () => h.editing }))
vi.mock('../../../shared/ui/Modal', () => ({
  default: ({ title, children }: { title: string; children: React.ReactNode }) => <section aria-label={title}>{children}</section>
}))

import NoteMusicHost from './NoteMusicHost'
import NoteMusicPlayer from './NoteMusicPlayer'
import NoteMusicRow from './NoteMusicRow'

const music = { url: '/api/note-music/0b6e7a52-3c1f-4c47-9d0e-2f6a8b1c4d5e', title: 'Evidências', duration_ms: 30_000 }
const row = (props = {}): string =>
  renderToStaticMarkup(<NoteMusicRow onPick={vi.fn()} onRemove={vi.fn(async () => {})} {...props} />)

beforeEach(() => {
  h.playing = null
  h.target = null
  h.editing = {
    song: null, title: '', titleError: null, text: 'oi', textError: null, range: { startMs: 65_000, lengthMs: 30_000 },
    previewing: false, step: null, error: null, canSave: false
  }
})

describe('NoteMusicPlayer', () => {
  it('mostra o nome, a duração e o botão de tocar, que vira parar', () => {
    const html = renderToStaticMarkup(<NoteMusicPlayer music={music} />)
    expect(html).toContain('aria-label="Tocar Evidências"')
    expect(html).toContain('0:30')
    expect(html).not.toContain('<audio')
    h.playing = music.url
    expect(renderToStaticMarkup(<NoteMusicPlayer music={music} />)).toContain('aria-label="Parar Evidências"')
  })

  it('endereço de fora não aparece', () => {
    expect(renderToStaticMarkup(<NoteMusicPlayer music={{ ...music, url: 'https://evil.example/a.mp3' }} />)).toBe('')
  })
})

describe('NoteMusicRow', () => {
  it('sem música convida; com música, trocar e tirar', () => {
    expect(row()).toContain('Adicionar música')
    const html = row({ music })
    expect(html).toContain('Trocar música')
    expect(html).toContain('aria-label="Tirar a música"')
    expect(html).toContain('Evidências')
  })
})

describe('janela da música', () => {
  it('fechada até alguém pedir', () => {
    expect(renderToStaticMarkup(<NoteMusicHost />)).toBe('')
  })

  it('antes do arquivo, só a escolha e o texto da nota', () => {
    h.target = {}
    const html = renderToStaticMarkup(<NoteMusicHost />)
    expect(html).toContain('Escolher arquivo')
    expect(html).toContain('value="oi"')
    expect(html).not.toContain('Começo do trecho')
    // Sem <form>: abre por cima do editor da nota.
    expect(html).not.toContain('<form')
  })

  it('com o arquivo: trecho, prévia e nome', () => {
    h.target = {}
    Object.assign(h.editing, { song: { name: 'a.mp3', durationMs: 200_000 }, title: 'Uma', canSave: true })
    const html = renderToStaticMarkup(<NoteMusicHost />)
    expect(html).toContain('Trocar arquivo')
    expect(html).toContain('1:05 de 3:20')
    expect(html).toContain('30 s')
    expect(html).toContain('Ouvir trecho')
    expect(html).toContain('value="Uma"')
  })

  it('salvando: diz a etapa e trava; erro aparece como alerta', () => {
    h.target = {}
    Object.assign(h.editing, { song: { name: 'a.mp3', durationMs: 200_000 }, step: 'cutting', previewing: true, error: 'Falhou.' })
    const html = renderToStaticMarkup(<NoteMusicHost />)
    expect(html).toContain('Cortando o trecho…')
    expect(html).toContain('Parar')
    expect(html).toMatch(/role="alert"[^>]*>Falhou\./)
  })
})
