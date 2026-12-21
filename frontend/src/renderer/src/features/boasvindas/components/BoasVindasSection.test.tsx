import { beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot())
const form = vi.hoisted(() => ({ value: {} as Record<string, unknown> }))
vi.mock('../hooks/useWelcomeConfig', () => ({ useWelcomeConfig: () => form.value }))
vi.mock('../../servers/hooks/useServerAccess', () => ({ useServerAccess: () => ({ can: () => true, canManage: () => true }) }))

import { useServerStore } from '../../servers/store/serverStore'
import type { WelcomeConfig } from '../api/boasVindas'
import { toDraft } from '../lib/draft'
import BoasVindasSection from './BoasVindasSection'

const config: WelcomeConfig = {
  enabled: true,
  message: 'Oi',
  channel_ids: ['c1'],
  rules: ['Respeito'],
  questions: [{ id: 'q', text: 'Joga?', multiple: false, required: false, options: [{ id: 'o', text: 'Sim', role_ids: ['r1'] }] }],
  rules_version: 1,
  role_problems: {}
}

function render(over: Record<string, unknown> = {}, saved: WelcomeConfig = config): string {
  form.value = { saved, draft: toDraft(saved), failed: false, saving: false, dirty: false, ...over }
  return renderToStaticMarkup(<BoasVindasSection />)
}

beforeEach(() => {
  const role = { id: 'r1', name: 'Jogador', permissions: 0, position: 1 }
  useServerStore.setState({
    currentServer: { id: 's1', name: 'Turma' } as never,
    channels: [{ id: 'c1', name: 'geral' }] as never,
    roles: [role] as never
  })
})

describe('Configurações › Boas-vindas', () => {
  it('sem servidor, carregando e com falha', () => {
    expect(render({ saved: null, draft: null })).toContain('Carregando')
    expect(render({ failed: true })).toContain('Não foi possível carregar as boas-vindas.')
    useServerStore.setState({ currentServer: null })
    expect(render()).toBe('')
  })

  it('mostra as partes, a prévia e só pede para salvar quando algo mudou', () => {
    const html = render()
    expect(html).toContain('Ligar as boas-vindas')
    expect(html).toContain('Boas-vindas a Turma')
    expect(html).toContain('Jogador')
    expect(html).not.toContain('alterações não salvas')
    expect(render({ dirty: true })).toContain('alterações não salvas')
  })

  it('rascunho com problema diz qual é e trava o salvar', () => {
    const html = render({ dirty: true, draft: { ...toDraft(config), rules: [''] } })
    expect(html).toContain('Escreva o texto de cada regra')
    expect(html).toMatch(/disabled=""[^>]*>Salvar</)
  })

  it('cargo que parou de ser dado e eu posso assumir', () => {
    const html = render({}, { ...config, role_problems: { r1: 'hierarchy' } })
    expect(html).toContain('Voltar a dar')
    expect(render({}, { ...config, role_problems: { r1: 'power' } })).not.toContain('Voltar a dar')
  })
})
