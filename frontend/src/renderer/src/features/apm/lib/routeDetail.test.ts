import { describe, expect, it } from 'vitest'
import type { QueryRow } from '../api/apmTypes'
import {
  errorsWithoutStatus,
  mostRepeated,
  queriesLabel,
  repeatedText,
  traceKind
} from './routeDetail'

const query = (id: string, repeated: number, max: number): QueryRow =>
  ({ id, repeated_requests: repeated, max_per_request: max }) as QueryRow

describe('detalhe da rota', () => {
  it('separa os erros da medição antiga, que não guardava o status', () => {
    expect(
      errorsWithoutStatus({
        errors: 10,
        statuses: [
          { status: 404, count: 6 },
          { status: 500, count: 1 }
        ]
      })
    ).toBe(3)
    expect(errorsWithoutStatus({ errors: 1, statuses: [{ status: 404, count: 2 }] })).toBe(0)
  })

  it('explica a consulta repetida', () => {
    // A de 20 vezes não se repetiu dentro de um pedido marcado: não é a culpada.
    const top = mostRepeated([query('a', 1, 4), query('b', 3, 14), query('c', 0, 20)])
    expect(top?.id).toBe('b')
    expect(repeatedText(35, top)).toContain('chegou a 14 vezes num pedido só')
    expect(mostRepeated([query('c', 0, 1)])).toBeNull()
    expect(repeatedText(35, null)).toMatch(
      /^Em 35% dos pedidos, a mesma consulta roda 3 vezes ou mais\. Em geral/
    )
  })

  it('dá nome aos exemplos', () => {
    expect(traceKind({ status: 200, bucket: 'slow' })).toBe('Mais lento')
    expect(traceKind({ status: 502, bucket: 'fast' })).toBe('Falha 502')
    expect(traceKind({ status: 200, bucket: 'x' })).toBe('Exemplo')
    expect(queriesLabel(1)).toBe('1 consulta')
    expect(queriesLabel(1200)).toBe('1.200 consultas')
  })
})
