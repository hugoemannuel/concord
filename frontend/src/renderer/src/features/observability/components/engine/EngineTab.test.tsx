import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { EngineReport } from '../../api/engine/engineReport'
import type { EngineReportState } from '../../hooks/engine/useEngineReport'
import { engineRow } from '../../lib/engine/engineRow.fakes'

const fetchEngineReport = vi.hoisted(() => vi.fn(() => new Promise(() => {})))
vi.mock('../../api/engine/engineReport', () => ({ fetchEngineReport }))

import EngineTab, { EngineTabBody } from './EngineTab'

const report = (over: Partial<EngineReport> = {}): EngineReport => ({
  from: '2026-12-19T00:00:00Z',
  to: '2026-12-26T00:00:00Z',
  engines: [
    engineRow(),
    engineRow({ engine: 'chromium', lives: 25, falls: 0, fps_ratio: 0.71, drop_encode_ratio: null })
  ],
  encoders: [engineRow({ key: 'NVENC H.265 · RTX 4070' })],
  gpus: [engineRow({ key: 'NVIDIA GeForce RTX 4070' })],
  versions: [engineRow({ key: '0.8.0' })],
  notes: [{ type: 'motor_caiu', what: 'no ar', reason: 'helper_exit', lives: 3, people: 2 }],
  ...over
})

const render = (state: EngineReportState): string =>
  renderToStaticMarkup(<EngineTabBody state={state} onRetry={() => {}} />)

describe('EngineTabBody', () => {
  it('os dois motores lado a lado, os motivos e as tabelas por codificador, placa e versão', () => {
    const html = render({ status: 'ready', report: report() })
    for (const text of [
      '<th scope="col" class="px-3 py-2 font-medium">Motor nativo</th>',
      '<th scope="col" class="px-3 py-2 font-medium">Chromium</th>',
      '3 de 40 (8%)',
      '97%',
      '71%',
      'O motor fechou sozinho',
      'NVENC H.265 · RTX 4070',
      'NVIDIA GeForce RTX 4070',
      '0.8.0'
    ]) {
      expect(html).toContain(text)
    }
  })

  it('só um motor no período: o outro fica com travessão, sem quebrar', () => {
    const html = render({ status: 'ready', report: report({ engines: [engineRow()], notes: [] }) })
    expect(html).toContain('Nenhuma queda nem recusa no período.')
    expect(html).toContain('<td>97%</td><td>—</td>')
  })

  it('sem lives no Windows, avisa', () => {
    const html = render({ status: 'ready', report: report({ engines: [], notes: [] }) })
    expect(html).toContain('Nenhuma live do app no Windows no período.')
  })

  it('estados: carregando, sem permissão e erro', () => {
    expect(render({ status: 'loading' })).toContain('aria-busy="true"')
    expect(render({ status: 'forbidden' })).toContain('Só para devs.')
    const error = render({ status: 'error' })
    expect(error).toContain('Não foi possível carregar os motores da live.')
    expect(error).toContain('Tentar de novo')
  })
})

describe('EngineTab', () => {
  it('começa carregando', () => {
    expect(renderToStaticMarkup(<EngineTab days={7} />)).toContain('Carregando motores da live…')
  })
})
