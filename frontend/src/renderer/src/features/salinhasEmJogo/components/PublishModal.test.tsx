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

const make = (
  over: Partial<PublishForm['draft']> = {},
  rest: Partial<PublishForm> = {}
): PublishForm => ({
  draft: { ...defaultDraft(new Date(2026, 11, 18, 15), 'toca'), ...over },
  set: () => {},
  voiceChannels: [{ id: 'c1', name: 'Jogatina' } as PublishForm['voiceChannels'][number]],
  textChannels: [{ id: 't1', name: 'geral' } as PublishForm['textChannels'][number]],
  error: null,
  sending: false,
  submit: async () => null,
  ...rest
})

const TOCA = { id: 'toca', name: 'Toca' } as never
const CLA = { id: 'cla', name: 'Clã' } as never

const render = (servers = [TOCA]): string =>
  renderToStaticMarkup(<PublishModal servers={servers} onClose={() => {}} onPublished={() => {}} />)

describe('PublishModal', () => {
  it('vagas: call, canal do aviso, "já temos" e quantas sobram', () => {
    form = make({ teamSize: 5, filled: 1 })
    const html = render()
    expect(html).toContain('Alcance da partida')
    expect(html).toContain('Servidores participantes')
    expect(html).toContain('Só este servidor')
    // Aberto pelo menu de um servidor: sem escolher servidor.
    expect(html).not.toContain('Servidor<')
    expect(html).toContain('Jogatina')
    expect(html).toContain('Avisar o time em')
    expect(html).toContain('# geral')
    expect(html).toContain('marcando @all')
    expect(html).toContain('Já temos')
    expect(html).toContain('Sobram 3 para outros servidores.')
    expect(html).toContain('Publicar vagas')
  })

  it('vagas internas não marcam @all e falam com pessoas do servidor', () => {
    form = make({ audience: 'server' })
    const html = render()
    expect(html).toContain('sem marcar @all')
    expect(html).toContain('pessoas deste servidor')
    expect(html).not.toContain('marcando @all')
  })

  it('duelo: jogadores por lado, sem "já temos"; sem call e com erro', () => {
    form = make(
      { kind: 'duelo', teamSize: 3 },
      { voiceChannels: [], error: 'Escolha a call da partida.' }
    )
    const html = render()
    expect(html).toContain('Jogadores por lado')
    expect(html).not.toContain('Já temos')
    expect(html).toContain('Nenhuma call')
    expect(html).toContain('role="alert"')
    expect(html).toContain('Lançar desafio')
  })

  it('pelo painel, com vários servidores, escolhe o servidor', () => {
    form = make()
    expect(render([TOCA, CLA])).toContain('Clã')
  })
})
