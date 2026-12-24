import { describe, expect, it } from 'vitest'
import { orphanButtons } from './phrase'
import { PLACES, rule } from './ruleFixture'
import { defaultChoice, missingFor, TEMPLATES } from './templates'

const find = (id: string): (typeof TEMPLATES)[number] => TEMPLATES.find((t) => t.id === id)!

describe('modelos', () => {
  it('escolhem o canal pelo nome', () => {
    expect(defaultChoice(find('boas-vindas'), PLACES).channelId).toBe('c2')
    expect(defaultChoice(find('lembrete-diario'), PLACES)).toEqual({ channelId: 'c1', roleId: 'r1' })
    expect(defaultChoice(find('boas-vindas'), null)).toEqual({ channelId: '', roleId: '' })
  })
  it('dizem o que falta', () => {
    expect(missingFor(find('boas-vindas'), { channelId: '', roleId: '' })).toContain('canal')
    expect(missingFor(find('cargo-por-botao'), { channelId: 'c1', roleId: '' })).toContain('cargo')
    expect(missingFor(find('sorteio'), { channelId: '', roleId: '' })).toBe('')
  })
  it('não repetem comando que já existe e não deixam botão sem dono', () => {
    const taken = TEMPLATES.flatMap((t) => t.build(defaultChoice(t, PLACES), []))
    const again = TEMPLATES.flatMap((t) => t.build(defaultChoice(t, PLACES), taken))
    const names = [...taken, ...again].map((r) => r.trigger.name).filter(Boolean)
    expect(new Set(names).size).toBe(names.length)
    expect(orphanButtons([...taken, ...again])).toEqual([])
    expect(find('cargo-por-botao').after!(again)).toContain('/regras2')
  })
  it('o aviso diz o comando do modelo', () => {
    const rules = find('cargo-por-botao').build({ channelId: '', roleId: 'r1' }, [rule()])
    expect(find('cargo-por-botao').after!(rules)).toBe('Escreva /cargos no canal em que o botão vai ficar.')
  })
})
