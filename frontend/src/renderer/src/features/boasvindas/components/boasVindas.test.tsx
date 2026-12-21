import { beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot())
vi.mock('../../../shared/ui/Modal', () => ({
  default: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  )
}))
vi.mock('../../chat/components/VoiceRecordButton', () => ({ default: () => null }))
vi.mock('../../chat/components/UnifiedMediaPickerPopover', () => ({ default: () => null }))
vi.mock('react-router-dom', () => ({ useNavigate: () => () => {} }))

import type { WelcomeConfig, WelcomeQuestion, WelcomeView } from '../api/boasVindas'
import { ComposerGate } from '../../chat/components/ComposerParts'
import { useServerStore } from '../../servers/store/serverStore'
import { useBoasVindasStore } from '../store/boasVindasStore'
import BoasVindasHost from './BoasVindasHost'
import ChipSelect from './ChipSelect'
import QuestionsEditor from './QuestionsEditor'
import RulesGateNotice from './RulesGateNotice'
import RulesEditor from './RulesEditor'
import WelcomePreview from './WelcomePreview'

const question: WelcomeQuestion = {
  id: 'q',
  text: 'O que você joga?',
  multiple: false,
  required: true,
  options: [
    { id: 'a', text: 'LoL' },
    { id: 'b', text: 'CS' }
  ]
}
const view = (over: Partial<WelcomeView> = {}): WelcomeView => ({
  enabled: true,
  show: true,
  rules_pending: true,
  completed: false,
  message: '',
  channel_ids: [],
  rules: ['Respeite todo mundo'],
  rules_version: 1,
  questions: [question],
  answers: {},
  ...over
})
const server = { id: 's1', name: 'Turma' }

function host(v: WelcomeView, mode: 'entry' | 'review' = 'entry'): string {
  useBoasVindasStore.setState({ byServer: { s1: v }, open: { serverId: 's1', mode } })
  return renderToStaticMarkup(<BoasVindasHost server={server} />)
}

beforeEach(() => {
  useBoasVindasStore.setState({ byServer: {}, open: null, dismissed: {} })
  useServerStore.setState({ channels: [{ id: 'c1', name: 'geral', server_id: 's1' }] as never })
})

describe('a tela de quem entra', () => {
  it('fechada não mostra nada', () => {
    expect(renderToStaticMarkup(<BoasVindasHost server={server} />)).toBe('')
  })

  it('regras: a marca de aceite e o botão travado', () => {
    const html = host(view())
    expect(html).toContain('Boas-vindas a Turma')
    expect(html).toContain('Respeite todo mundo')
    expect(html).toContain('Li e aceito as regras')
    expect(html).toMatch(/disabled=""[^>]*>Aceitar as regras/)
    expect(html).toContain('Passo 1 de 2')
  })

  it('continua na pergunta que faltava, com a resposta marcada', () => {
    const html = host(view({ rules_pending: false, answers: { q: ['b'] } }))
    expect(html).toContain('O que você joga?')
    expect(html).toContain('Obrigatória · Escolha uma')
    expect(html.match(/aria-checked="true"/g)).toHaveLength(1)
    expect(html).toContain('Concluir')
  })

  it('rever: as regras só para ler', () => {
    const html = host(view({ completed: true, rules_pending: false, show: false }), 'review')
    expect(html).toContain('Regras e respostas')
    expect(html).not.toContain('Li e aceito')
  })
})

describe('no lugar do campo de mensagem', () => {
  const gate = (reason: string | undefined): string =>
    renderToStaticMarkup(
      <ComposerGate serverId="s1" disabledReason={reason}>
        campo
      </ComposerGate>
    )
  it('sem o aceite, o aviso leva às regras; com ele, vale o aviso de sempre', () => {
    useBoasVindasStore.setState({ byServer: { s1: view() } })
    expect(gate('Sem permissão')).toContain('Ver as regras')
    useBoasVindasStore.setState({ byServer: { s1: view({ rules_pending: false }) } })
    expect(gate('Sem permissão')).toContain('Sem permissão')
    expect(gate(undefined)).toBe('campo')
  })
})

it('no fórum, que não tem campo de mensagem, o aviso aparece e some com o aceite', () => {
  useBoasVindasStore.setState({ byServer: { s1: view() } })
  expect(renderToStaticMarkup(<RulesGateNotice serverId="s1" />)).toContain('Ver as regras')
  useBoasVindasStore.setState({ byServer: { s1: view({ rules_pending: false }) } })
  expect(renderToStaticMarkup(<RulesGateNotice serverId="s1" />)).toBe('')
})

describe('a prévia do dono', () => {
  const draft = { enabled: true, message: '', channel_ids: ['c1'], rules: [], questions: [] }
  it('vazia explica o que falta; com texto mostra o passo', () => {
    expect(renderToStaticMarkup(<WelcomePreview serverName="Turma" draft={{ ...draft, channel_ids: [] }} channels={[]} />)).toContain('para ver aqui')
    const html = renderToStaticMarkup(<WelcomePreview serverName="Turma" draft={{ ...draft, message: 'Oi, gente' }} channels={[]} />)
    expect(html).toContain('Oi, gente')
    expect(html).toContain('Passo 1 de 2')
  })
  it('canais sugeridos', () => {
    const html = renderToStaticMarkup(<WelcomePreview serverName="Turma" draft={draft} channels={[{ id: 'c1', name: 'geral' }]} />)
    expect(html).toContain('Por onde começar')
    expect(html).toContain('geral')
  })
})

describe('os editores', () => {
  it('regras: travam no limite e as pontas não sobem nem descem', () => {
    const html = renderToStaticMarkup(<RulesEditor rules={Array(16).fill('r')} onChange={() => {}} />)
    expect(html).toContain('16 de 16')
    expect(html).toMatch(/disabled=""[^>]*>.*Adicionar regra/)
    expect(html).toMatch(/aria-label="Subir a regra 1"[^>]*disabled|disabled=""[^>]*aria-label="Subir a regra 1"/)
  })

  it('perguntas: o cargo que parou de ser dado aparece com o motivo', () => {
    const questions: WelcomeConfig['questions'] = [{ ...question, options: [{ id: 'a', text: 'LoL', role_ids: ['r1', 'r2'] }] }]
    const html = renderToStaticMarkup(
      <QuestionsEditor
        questions={questions}
        roles={{ all: [{ id: 'r1', name: 'Jogador' }], offerable: [{ id: 'r3', name: 'Livre' }], problems: { r1: 'power' } }}
        onChange={() => {}}
      />
    )
    expect(html).toContain('Jogador: tem permissão de moderação ou administração')
    expect(html).toContain('Cargo apagado')
    expect(html).toContain('<option value="r3">Livre</option>')
  })

  it('a lista não oferece o que já foi escolhido e some no limite', () => {
    const items = [
      { id: '1', name: 'um' },
      { id: '2', name: 'dois' }
    ]
    const render = (max: number): string =>
      renderToStaticMarkup(
        <ChipSelect label="Itens" placeholder="Pôr" chosen={[items[0]]} options={items} max={max} onAdd={() => {}} onRemove={() => {}} />
      )
    expect(render(5)).not.toContain('<option value="1">')
    expect(render(5)).toContain('<option value="2">')
    expect(render(1)).not.toContain('<select')
  })
})
