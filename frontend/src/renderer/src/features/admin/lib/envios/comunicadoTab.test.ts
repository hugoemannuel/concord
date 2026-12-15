import { describe, expect, it } from 'vitest'
import type { ComunicadoInput, ComunicadoProgress, ComunicadosOverview } from '../../api/envios/comunicados'
import { comunicadoTabView, confirmedInput } from './comunicadoTab'

const overview: ComunicadosOverview = { accounts: 142, sending: null, history: [] }
const progress: ComunicadoProgress = { id: 'e1', all: true, test: false, recipients: 142, sent: 1, failed: 0, started_at: '' }
const repeat: ComunicadoInput = { text: 'Oi', all: true, to: [], confirm_repeat: true, expected: 142 }
const draft = { text: 'Oi', testedText: 'Oi', audience: 'all' as const, picked: [] }

describe('comunicadoTabView', () => {
  it('carregando: sem número nem histórico', () => {
    expect(comunicadoTabView(null, null, { busy: null, repeat: null }, null)).toEqual({
      accounts: null,
      sendingElsewhere: false,
      history: null,
      sendingId: null,
      pending: null
    })
  })

  it('envio de outra pessoa em andamento trava esta tela; o próprio não', () => {
    expect(comunicadoTabView(overview, progress, { busy: null, repeat: null }, null).sendingElsewhere).toBe(true)
    expect(comunicadoTabView(overview, progress, { busy: 'send', repeat: null }, null)).toMatchObject({
      accounts: 142,
      sendingElsewhere: false,
      sendingId: 'e1'
    })
  })

  it('o repetido pedido pelo servidor passa na frente', () => {
    expect(comunicadoTabView(overview, null, { busy: null, repeat }, 'all').pending).toBe('repeat')
    expect(comunicadoTabView(overview, null, { busy: null, repeat: null }, 'list').pending).toBe('list')
  })
})

describe('confirmedInput', () => {
  it('o repetido sai como o servidor devolveu; o resto, do rascunho com o número', () => {
    expect(confirmedInput('repeat', repeat, draft, 142)).toBe(repeat)
    expect(confirmedInput('all', null, draft, 142)).toMatchObject({ all: true, expected: 142, confirm_repeat: false })
    expect(confirmedInput('repeat', null, draft, null)).toMatchObject({ expected: 0 })
  })
})
