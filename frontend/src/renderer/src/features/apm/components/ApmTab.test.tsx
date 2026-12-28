import { describe, expect, it, vi } from 'vitest'
import type { ReactElement } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  query,
  queryDetail,
  route,
  routeDetail,
  screenDetail,
  screens,
  summary,
  totals,
  win
} from '../lib/apmFixtures'
import type { ApmData } from '../lib/apmData'
import { readApmUrl } from '../lib/apmUrl'
import ApmTab from './ApmTab'
import { AttentionList } from './overview/AttentionList'
import { OverviewView } from './overview/OverviewView'
import { QueryBody } from './queries/QueryDetailView'
import { QueriesTable } from './queries/QueriesTable'
import { QueriesBody } from './queries/QueriesView'
import { RouteBody } from './routes/RouteDetailView'
import { RouteFilters } from './routes/RouteFilters'
import { RoutesTable } from './routes/RoutesTable'
import { RoutesBody } from './routes/RoutesView'
import { ScreenBody } from './screens/ScreenDetailView'
import { ScreensBody } from './screens/ScreensView'
import { DataBlock } from './shared/DataBlock'
import { TotalsTiles } from './shared/TotalsTiles'
import { PeriodCard } from './timeline/PeriodCard'
import { PeriodRail } from './timeline/PeriodRail'

const html = (el: ReactElement, path = '/'): string =>
  renderToStaticMarkup(<MemoryRouter initialEntries={[path]}>{el}</MemoryRouter>)
const text = (markup: string): string =>
  markup
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
const noop = vi.fn()
const ready = <T,>(data: T): ApmData<T> => ({
  data,
  failed: false,
  busy: false,
  stale: false,
  at: 0
})

describe('aba Desempenho', () => {
  it('abre com o período no topo e as quatro visões, conforme a URL', () => {
    const out = html(<ApmTab />, '/admin/desempenho?ver=rotas&periodo=24h')
    expect(out.indexOf('Últimas 24 horas')).toBeLessThan(out.indexOf('Visões do desempenho'))
    expect(out).toMatch(/aria-pressed="true" aria-label="Últimas 24 horas"/)
    expect(out).toMatch(/aria-current="page"[^>]*>Rotas</)
    for (const [view, back] of [
      ['rotas&rota=GET+/x', 'Todas as rotas'],
      ['consultas&consulta=ab', 'Todas as consultas'],
      ['telas&tela=Chat', 'Todas as telas']
    ]) {
      expect(html(<ApmTab />, `/admin/desempenho?ver=${view}`)).toContain(back)
    }
    expect(html(<ApmTab />)).toContain('Carregando o resumo')
  })

  it('a linha do tempo tem o eixo inteiro, a marca de sem medição e as pontas para o teclado', () => {
    const out = html(<PeriodRail series={summary.period} zoom={null} onZoom={noop} />)
    expect(out.match(/role="slider"/g)).toHaveLength(2)
    expect(out).toContain('aria-label="Começo do trecho"')
    // O trecho sem medição fica no lugar dele (o 2º de 4 pontos), com largura de um ponto.
    expect(out).toMatch(/left:25%;width:25%;background-image:repeating-linear-gradient/)
    expect(text(out)).toContain('Sem medição')
    expect(out).not.toContain('Ver o período todo')
  })

  it('com um trecho escolhido, mostra qual e como desfazer', () => {
    const zoom = { from: '2026-12-27T10:05:00Z', to: '2026-12-27T10:15:00Z' }
    const out = text(html(<PeriodRail series={summary.period} zoom={zoom} onZoom={noop} />))
    expect(out).toMatch(/Mostrando \d{2}\/\d{2}, \d{2}:05 a \d{2}:15/)
    expect(out).toContain('Ver o período todo')
  })

  it('avisa no topo quando o servidor parou e quando a medição é antiga', () => {
    const collection = {
      ...summary.collection,
      last_at: '2026-12-27T10:01:00Z',
      detailed_since: '2026-12-27T10:10:00Z'
    }
    const out = text(
      html(
        <PeriodCard
          state={ready({ ...summary, collection })}
          range="6h"
          zoom={null}
          onRange={noop}
          onZoom={noop}
          onRefresh={noop}
        />
      )
    )
    expect(out).toContain('O servidor parou de medir às')
    expect(out).toContain('falhas do servidor aparecem como recusas')
  })

  it('o resumo compara com antes e só mostra percentil com amostra', () => {
    const out = text(html(<TotalsTiles current={totals} previous={{ ...totals, p95_ms: 90 }} />))
    expect(out).toContain('piorou, antes 90 ms')
    const few = text(html(<TotalsTiles current={{ ...totals, requests: 30 }} previous={null} />))
    expect(few).toContain('poucos dados para medir')
    expect(few).toContain('Sem comparação')
  })

  it('a visão geral junta números, avisos e gráficos; vazia, explica a coleta', () => {
    const view = (data: typeof summary): string =>
      text(
        html(
          <OverviewView
            summary={ready(data)}
            query="range=6h"
            version={0}
            onOpen={noop}
            onRetry={noop}
          />
        )
      )
    const full = view(summary)
    for (const part of [
      'O que arrumar primeiro',
      'Tempo de resposta',
      'Pedidos com erro',
      'sem medição',
      'Observabilidade, aba Servidor'
    ]) {
      expect(full).toContain(part)
    }
    expect(view({ ...summary, current: { ...totals, requests: 0 } })).toContain('a cada minuto')
  })

  it('os avisos dizem o motivo; sem nenhum, diz que está tudo bem', () => {
    const item = {
      kind: 'falhas',
      severity: 'alta',
      route: 'GET /x',
      count: 9,
      total: 100,
      pct: 9,
      ms: 1
    } as const
    const out = text(html(<AttentionList items={[item]} onOpen={noop} />))
    expect(out).toContain('Está dando erro Urgente GET /x 9 de 100 pedidos')
    expect(html(<AttentionList items={[]} onOpen={noop} />)).toContain('Nada fora do normal')
  })
})

describe('tabelas e detalhes', () => {
  it('a tabela de rotas diz a ordem ao leitor de tela', () => {
    const out = html(<RoutesTable rows={[route]} sort="p95.asc" onSort={noop} onOpen={noop} />)
    expect(out.match(/aria-sort="ascending"/g)).toHaveLength(1)
    expect(text(out)).toContain('GET /channels/:id/messages')
    expect(text(out)).toContain('2 com falha N+1 em 35% dos pedidos 6 recusados')
    expect(html(<RoutesTable rows={[route]} sort="" onSort={noop} onOpen={noop} />)).toContain(
      'aria-sort="descending"'
    )
  })

  it('os filtros contam as rotas e oferecem limpar', () => {
    const rows = [route, { ...route, route: 'POST /api/y', errors_5xx: 0 }]
    const url = readApmUrl(new URLSearchParams('ver=rotas&filtro=falhas'))
    const out = text(html(<RouteFilters rows={rows} shown={1} url={url} onChange={noop} />))
    expect(out).toContain('Com falha 1')
    expect(out).toContain('1 de 2 rotas')
    expect(out).toContain('Limpar filtros')
  })

  it('as listas dizem quando estão vazias e quando o filtro não achou nada', () => {
    const lists = (params: string, endpoints = [route], queries = [query]): string[] => {
      const props = { url: readApmUrl(new URLSearchParams(params)), onFilter: noop, onOpen: noop }
      const data = { ...win, db_total_ms: 12_000, queries }
      return [
        text(html(<RoutesBody endpoints={endpoints} {...props} />)),
        text(html(<QueriesBody data={data} {...props} />))
      ]
    }
    const [routes, queries] = lists('')
    expect(routes).toContain('1 rota')
    expect(queries).toContain('1 consulta. O servidor passou 12 s esperando o banco')
    expect(lists('ver=rotas&busca=zzz')[0]).toContain('Nenhuma rota com estes filtros')
    expect(lists('ver=consultas&busca=zzz')[1]).toContain('Nenhuma consulta com esta busca')
    const empty = lists('', [], [])
    expect(empty[0]).toContain('Nenhuma rota usada neste período')
    expect(empty[1]).toContain('Nenhuma consulta medida neste período')
  })

  it('o detalhe da rota explica a repetição, os erros e o exemplo', () => {
    const out = text(html(<RouteBody detail={routeDetail} onOpenQuery={noop} />))
    expect(out).toContain('chegou a 14 vezes num pedido só')
    expect(out).toContain('404 não encontrado Pedido recusado 5')
    expect(out).toContain('Sem detalhe (medição antiga)')
    expect(out).toContain('Mais lento 90 consultas repete consulta')
    expect(out).toContain('3 vezes')
    expect(out).toContain('as primeiras 3 estão aqui')
    const calm = {
      ...routeDetail,
      errors: 0,
      statuses: [],
      queries: [],
      traces: [],
      current: { ...totals, n_plus_one_pct: 0 }
    }
    const quiet = text(html(<RouteBody detail={calm} onOpenQuery={noop} />))
    expect(quiet).toContain('Nenhum erro neste período')
    expect(quiet).toContain('Eles entram de 5 em 5 minutos')
  })

  it('as consultas mostram o peso, a repetição e quem usa', () => {
    expect(text(html(<QueriesTable rows={[query]} onOpen={noop} />))).toContain(
      'Repete até 14 vezes num pedido'
    )
    const out = text(html(<QueryBody detail={queryDetail} onOpenRoute={noop} />))
    expect(out).toContain('SELECT id FROM messages WHERE channel_id = $1')
    expect(out).toContain('GET /api/channels/:id/messages')
  })

  it('as telas mostram quem engasga, em que aparelho e versão', () => {
    const out = text(html(<ScreensBody data={screens} sort="" onSort={noop} onOpen={noop} />))
    expect(out).toContain('Página aberta (conversa, amigos e outras) Ao atualizar 20%')
    expect(out).toContain('Computador 0.8.10 24%')
    expect(out).toContain('Navegador Outra versão')
    expect(
      text(
        html(
          <ScreensBody data={{ ...screens, versions: [] }} sort="" onSort={noop} onOpen={noop} />
        )
      )
    ).toContain('Nenhuma versão medida')
    const detail = text(html(<ScreenBody detail={screenDetail} />))
    expect(detail).toContain('evitou 50% do trabalho')
    expect(detail).toContain('/servers/:id')
    expect(text(html(<ScreenBody detail={{ ...screenDetail, samples: [] }} />))).toContain(
      'Nenhum exemplo guardado'
    )
  })

  it('atualizar não apaga a tela: o dado fica, e a falha vira uma linha', () => {
    const block = (state: ApmData<string>): string =>
      html(
        <DataBlock state={state} what="as rotas" onRetry={noop}>
          {(d) => <p>{d}</p>}
        </DataBlock>
      )
    expect(block({ ...ready('dado'), busy: true })).toContain('<p>dado</p>')
    expect(block({ ...ready('dado'), busy: true })).not.toContain('opacity-60')
    expect(block({ ...ready('dado'), busy: true, stale: true })).toContain('opacity-60')
    expect(block({ ...ready('dado'), failed: true })).toMatch(
      /Não deu para atualizar as rotas.*<p>dado<\/p>/
    )
    expect(block({ data: null, failed: true, busy: false, stale: false, at: 0 })).toContain(
      'Não deu para carregar as rotas.'
    )
    expect(block({ data: null, failed: false, busy: true, stale: false, at: 0 })).toContain(
      'Carregando as rotas'
    )
  })
})
