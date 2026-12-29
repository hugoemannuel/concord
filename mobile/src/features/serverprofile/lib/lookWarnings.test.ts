// Cópia do desktop (frontend/src/renderer/src/features/serverprofile/lib/lookWarnings.test.ts): mantenha os dois iguais (menos o rótulo do expect, que o Jest não tem).
import type { ServerThemeCustom } from '../api/serverProfile'
import { STARTERS } from '../../appearance/lib/starters'
import { lookWarnings } from './lookWarnings'

const warn = (custom: ServerThemeCustom, starter = ''): string[] =>
  lookWarnings({ starter, image: '', dim: 50, custom })

describe('lookWarnings', () => {
  it('fundo pronto ou nada feito à mão: sem aviso', () => {
    expect(warn({})).toEqual([])
    for (const { id } of STARTERS) expect(warn({}, id)).toEqual([])
  })

  it('cores que se leem bem: sem aviso', () => {
    expect(warn({ colors: ['#101828'], text: '#ffffff', border: '#7aa2ff' })).toEqual([])
    expect(warn({ colors: ['#ffffff'], text: '#101828' })).toEqual([])
  })

  it('texto quase da cor do fundo: difícil de ler, e o app ajusta', () => {
    const [text] = warn({ colors: ['#101828'], text: '#1c2740' })
    expect(text).toContain('texto')
    expect(text).toContain('ajusta')
  })

  it('fundo de tom médio: o app escurece ou clareia', () => {
    expect(warn({ colors: ['#e01030'] })[0]).toMatch(/mais escuro/)
    expect(warn({ colors: ['#ff4040'] })[0]).toMatch(/mais claro/)
  })

  it('degradê que mistura claro e escuro também avisa', () => {
    expect(warn({ colors: ['#000000', '#ffffff'] })).toHaveLength(1)
  })

  it('borda que some no fundo', () => {
    expect(warn({ colors: ['#101828'], border: '#121a2a' })[0]).toContain('borda')
  })
})
