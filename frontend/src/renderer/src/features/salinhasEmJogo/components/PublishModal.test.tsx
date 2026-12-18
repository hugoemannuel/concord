import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { PublishForm } from '../hooks/usePublishForm'
import { defaultDraft } from '../lib/publishForm'
import PublishModal from './PublishModal'

vi.mock('../../../shared/ui/Modal', () => ({
  default: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  )
}))

let form: PublishForm
vi.mock('../hooks/usePublishForm', () => ({ usePublishForm: () => form }))

const make = (over: Partial<PublishForm['draft']> = {}, rest: Partial<PublishForm> = {}): PublishForm => ({
  draft: { ...defaultDraft(new Date(2026, 11, 18, 15), 'toca'), ...over },
  set: () => {},
  voiceChannels: [{ id: 'c1', name: 'Jogatina' } as PublishForm['voiceChannels'][number]],
  error: null,
  sending: false,
  submit: async () => null,
  ...rest
})

const render = (): string =>
  renderToStaticMarkup(
    <PublishModal servers={[{ id: 'toca', name: 'Toca' } as never]} onClose={() => {}} onPublished={() => {}} />
  )

describe('PublishModal', () => {
  it('vagas: servidor, call, "já temos" e quantas sobram', () => {
    form = make({ teamSize: 5, filled: 1 })
    const html = render()
    expect(html).toContain('Toca')
    expect(html).toContain('Jogatina')
    expect(html).toContain('Já temos')
    expect(html).toContain('Sobram 3 para outros servidores.')
    expect(html).toContain('Publicar vagas')
  })

  it('duelo: jogadores por lado, sem "já temos"; sem call e com erro', () => {
    form = make({ kind: 'duelo', teamSize: 3 }, { voiceChannels: [], error: 'Escolha a call da partida.' })
    const html = render()
    expect(html).toContain('Jogadores por lado')
    expect(html).not.toContain('Já temos')
    expect(html).toContain('Nenhuma call')
    expect(html).toContain('role="alert"')
    expect(html).toContain('Lançar desafio')
  })
})
