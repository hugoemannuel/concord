import { describe, expect, it, vi } from 'vitest'
import { focusItemRow, returnFocusStep } from './returnFocus'

describe('returnFocusStep', () => {
  it('com o detalhe aberto, só guarda qual é', () => {
    expect(returnFocusStep('rota-a', true, '')).toEqual({ last: 'rota-a', focus: '' })
  })

  it('fechou e a lista já está na tela: o foco volta uma vez só', () => {
    const closed = returnFocusStep('', true, 'rota-a')
    expect(closed).toEqual({ last: '', focus: 'rota-a' })
    expect(returnFocusStep('', true, closed.last)).toEqual({ last: '', focus: '' })
  })

  it('fechou um detalhe aberto direto por um link: espera a lista chegar', () => {
    const waiting = returnFocusStep('', false, 'rota-a')
    expect(waiting).toEqual({ last: 'rota-a', focus: '' })
    expect(returnFocusStep('', true, waiting.last).focus).toBe('rota-a')
  })
})

describe('focusItemRow', () => {
  interface FakeRow {
    dataset: { apmItem: string }
    focus: ReturnType<typeof vi.fn>
  }
  interface FakePage {
    rows: FakeRow[]
    doc: { body: unknown; activeElement: unknown; querySelectorAll: () => FakeRow[] }
  }
  function page(items: string[]): FakePage {
    const rows = items.map((apmItem) => ({ dataset: { apmItem }, focus: vi.fn() }))
    const body = {}
    return { rows, doc: { body, activeElement: body, querySelectorAll: () => rows } }
  }
  const run = (item: string, doc: unknown): void => focusItemRow(item, doc as Document)

  it('foca a linha do item, mesmo com aspas e barras no nome', () => {
    const { rows, doc } = page(['GET /a', 'GET /b/"x"\\y'])
    run('GET /b/"x"\\y', doc)
    expect(rows[1].focus).toHaveBeenCalledOnce()
    expect(rows[0].focus).not.toHaveBeenCalled()
  })

  it('não tira o foco de quem já foi para outro lugar', () => {
    const { rows, doc } = page(['GET /a'])
    doc.activeElement = { tagName: 'INPUT' }
    run('GET /a', doc)
    expect(rows[0].focus).not.toHaveBeenCalled()
  })

  it('sem item ou com a linha fora da lista, não faz nada', () => {
    const { rows, doc } = page(['GET /a'])
    run('', doc)
    run('GET /sumiu', doc)
    expect(rows[0].focus).not.toHaveBeenCalled()
  })
})
