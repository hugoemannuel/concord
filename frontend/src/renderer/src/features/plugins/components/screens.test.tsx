import { beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot())

const h = vi.hoisted(() => ({ canManage: true, loaded: true }))
vi.mock('../../announcements/store/avisosStore', () => ({
  useAvisosStore: (sel: (s: unknown) => unknown) => sel(h)
}))
// O Modal abre num portal; aqui basta o conteúdo.
vi.mock('../../../shared/ui/Modal', () => ({
  default: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  )
}))

import { PuzzleIcon } from '../../../shared/ui/icons'
import { testHosted, testPlugin } from '../lib/pluginFixture'
import { PluginLinkView } from '../pages/PluginLinkPage'
import PluginReviewPage from '../pages/PluginReviewPage'
import { useMyPluginsStore } from '../store/myPluginsStore'
import { usePluginEditorStore } from '../store/pluginEditorStore'
import { usePluginReviewStore } from '../store/pluginReviewStore'
import { usePluginsStore } from '../store/pluginsStore'
import ConsentModal from './ConsentModal'
import { TargetsView } from './InstallPlugin'
import ReportPluginModal from './ReportPluginModal'
import SendConfirmModal from './SendConfirmModal'
import OfficialPluginsList from './settings/OfficialPluginsList'
import PluginsUserSection from './settings/PluginsUserSection'
import ShowcaseTab from './settings/ShowcaseTab'

const html = (node: React.ReactNode): string => renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>)
const noop = (): void => undefined
const source = { html: '<p>oi</p>', name: 'Bolão', description: 'd', icon: 'dado' as const, permissions: [] }

beforeEach(() => {
  useMyPluginsStore.setState({ plugins: null, failed: false })
  usePluginEditorStore.getState().close()
  usePluginsStore.setState({ catalog: null })
  Object.assign(h, { canManage: true, loaded: true })
})

describe('pedir permissão', () => {
  it('não verificado: mostra o aviso, quem fez e o que ele vai poder fazer', () => {
    const out = html(<ConsentModal plugin={testHosted({ enabled: false, permissions: ['mensagens.ler'] })} onAnswer={noop} />)
    expect(out).toContain('Ligar Placar?')
    expect(out).toContain('O time da Salinha não conferiu este plugin.')
    expect(out).toContain('Feito por @mugis')
    expect(out).toContain('Ver as mensagens novas do canal')
  })

  it('versão nova que pede mais: mostra só o que falta aceitar', () => {
    const p = testHosted({ status: 'approved', permissions: ['contexto', 'internet'], granted: ['contexto'] })
    const out = html(<ConsentModal plugin={p} onAnswer={noop} />)
    expect(out).toContain('Placar quer mais permissões')
    expect(out).toContain('Acessar a internet')
    expect(out).not.toContain('Saber quem você é')
    expect(out).not.toContain('não conferiu')
  })
})

describe('mandar mensagem', () => {
  const confirm = (text: string): string =>
    html(<SendConfirmModal pluginName="Placar" channelName="geral" text={text} onAnswer={noop} />)

  it('mostra o texto como texto e oferece "sempre permitir"', () => {
    const out = confirm('<b>oi</b>')
    expect(out).toContain('&lt;b&gt;oi&lt;/b&gt;')
    expect(out).toContain('#geral')
    expect(out).toContain('Sempre permitir neste plugin')
  })

  it('chama todo mundo: avisa e não deixa liberar para sempre', () => {
    const out = confirm('oi @all')
    expect(out).toContain('chama todo mundo')
    expect(out).not.toContain('Sempre permitir')
  })
})

it('denunciar mostra os motivos', () => {
  const out = html(<ReportPluginModal plugin={{ id: 'a', name: 'Placar' }} onClose={noop} />)
  expect(out.match(/type="radio"/g)).toHaveLength(5)
})

describe('Configurações → Plugins', () => {
  it('sem nenhum plugin, já mostra como criar: IA, modelos e código', () => {
    useMyPluginsStore.setState({ plugins: [] })
    const out = html(<PluginsUserSection />)
    for (const text of ['Criar com IA', 'Copiar e abrir o Claude', 'Copiar e abrir o ChatGPT', 'Enquete rápida', 'Cronômetro do grupo', 'Sorteio', 'Abrir o editor vazio']) {
      expect(out).toContain(text)
    }
    // O MCP da Salinha é embutido: aparece mesmo para quem não tem plugin.
    expect(out).toContain('MCP da Salinha')
  })

  it('com plugins: a lista, o recado do time e o que dá para fazer em cada um', () => {
    useMyPluginsStore.setState({
      plugins: [
        testHosted({ status: 'rejected', review_note: 'Falta explicar.' }),
        testHosted({ id: 'b', status: 'removed' }),
        testPlugin({ id: 'c' })
      ]
    })
    const out = html(<PluginsUserSection />)
    expect(out).toContain('Recado do time: Falta explicar.')
    expect(out).toContain('Tirado do ar')
    expect(out.match(/>Testar num canal</g)).toHaveLength(1)
    expect(out.match(/>Editar</g)).toHaveLength(1)
  })

  it('lista que não carregou oferece tentar de novo', () => {
    useMyPluginsStore.setState({ failed: true })
    expect(html(<PluginsUserSection />)).toContain('Tentar de novo')
  })

  it('editor: código, ficha, prévia e, só no salvo, compartilhar e versões', () => {
    usePluginEditorStore.getState().openNew({ ...source, html: '<script>salinha.aviso("oi");localStorage.a=1</script>' })
    const novo = html(<PluginsUserSection />)
    expect(novo).toContain('Preparando a prévia…')
    expect(novo).toContain('O código usa algo que não está marcado: mostrar avisos no app.')
    expect(novo).toContain('guarda dados no navegador')
    expect(novo).not.toContain('Apagar plugin')

    const plugin = testHosted({ link_enabled: true })
    usePluginEditorStore.setState({ draft: source, saved: source, plugin })
    const salvo = html(<PluginsUserSection />)
    for (const text of ['Copiar link', 'Pedir para entrar na vitrine', 'Versões', 'Apagar plugin', 'Mudar com IA']) {
      expect(salvo).toContain(text)
    }
  })

  it('tirado do ar: mostra o motivo, não edita e só deixa apagar', () => {
    usePluginEditorStore.setState({ draft: source, saved: source, plugin: testHosted({ status: 'removed', review_note: 'golpe' }) })
    const out = html(<PluginsUserSection />)
    expect(out).toContain('O time da Salinha tirou este plugin do ar. Motivo: golpe')
    expect(out).toContain('<fieldset disabled=""')
    expect(out).toContain('Apagar plugin')
    expect(out).not.toContain('Copiar link')
    expect(out).not.toContain('>Salvar<')
  })

  it('vitrine vazia e com plugins', () => {
    usePluginsStore.setState({ catalog: [] })
    expect(html(<ShowcaseTab />)).toContain('O seu pode ser o primeiro.')
    usePluginsStore.setState({ catalog: [testPlugin()] })
    expect(html(<ShowcaseTab />)).toContain('Instalar num servidor')
  })
})

describe('instalar', () => {
  const targets = [
    { id: 's1', name: 'Turma', icon_url: null, installed: false },
    { id: 's2', name: 'Família', icon_url: null, installed: true }
  ]
  const view = (props: { targets?: typeof targets | null; failed?: boolean }): string =>
    html(<TargetsView plugin={testHosted()} targets={props.targets ?? null} failed={props.failed ?? false} onReload={noop} />)

  it('servidores que a pessoa gerencia, com o que já tem o plugin', () => {
    const out = view({ targets })
    expect(out).toContain('Turma')
    expect(out).toMatch(/<button[^>]*disabled=""[^>]*>Instalado</)
  })

  it('nenhum servidor, falha e carregando', () => {
    expect(view({ targets: [] })).toContain('Você não gerencia nenhum servidor.')
    expect(view({ failed: true })).toContain('Não foi possível carregar os seus servidores.')
    expect(view({})).not.toContain('Instalar')
  })

  it('página do link: o plugin, o erro ou o esqueleto', () => {
    expect(html(<PluginLinkView plugin={testHosted()} error={null} />)).toContain('O que ele vai poder fazer')
    expect(html(<PluginLinkView plugin={null} error="Este plugin não existe mais." />)).toContain('não existe mais')
    expect(html(<PluginLinkView plugin={null} error={null} />)).not.toContain('O que ele vai poder fazer')
  })
})

it('plugin oficial: um registro vira um cartão do app, sem iframe', () => {
  const plugins = [{ id: 'mcp', name: 'MCP', description: 'Ligue sua IA', icon: PuzzleIcon, Content: () => <p>oi</p> }]
  const out = html(<OfficialPluginsList plugins={plugins} />)
  expect(out).toContain('Feitos pela Salinha')
  expect(out).toContain('Ligue sua IA')
  expect(out).not.toContain('<iframe')
  expect(html(<OfficialPluginsList plugins={[]} />)).toBe('')
})

describe('revisão do time', () => {
  it('fila com a versão nova de um aprovado, denúncia e as decisões', () => {
    usePluginReviewStore.setState({
      pending: [testHosted({ status: 'approved', version: 4, live_version: 2, review_version: 4 }), testPlugin({ id: 'u', status: 'pending' })],
      reports: [
        { id: 'r', plugin_id: 'a', plugin_name: 'Placar', version: 2, reason: 'golpe', details: 'pede senha', reporter_username: 'bia', created_at: 't' }
      ],
      failed: false
    })
    const out = html(<PluginReviewPage />)
    expect(out).toContain('Versão 4 quer entrar no lugar da 2, que está na vitrine.')
    expect(out).toContain('Página de fora: https://placar.test/painel')
    expect(out).toContain('pede senha')
    expect(out.match(/>Aprovar</g)).toHaveLength(2)
  })

  it('fila vazia e falha', () => {
    usePluginReviewStore.setState({ pending: [], reports: [], failed: true })
    const out = html(<PluginReviewPage />)
    expect(out).toContain('Nada esperando você.')
    expect(out).toContain('Não foi possível carregar a fila.')
  })

  it('quem não é do time não vê; enquanto não se sabe, nada', () => {
    h.canManage = false
    expect(html(<PluginReviewPage />)).toBe('')
    h.loaded = false
    expect(html(<PluginReviewPage />)).toBe('')
  })
})
