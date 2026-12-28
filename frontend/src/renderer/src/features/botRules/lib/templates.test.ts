import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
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
  it('o de ticket abre, pergunta antes de fechar e só quem gerencia mostra o botão', () => {
    const rules = find('ticket').build({ channelId: '', roleId: '' }, [])
    expect(rules.map((r) => r.actions[0].type)).toEqual(['reply', 'open_ticket', 'reply', 'close_ticket'])
    expect(rules[0].conditions.managers_only).toBe(true)
    expect(find('ticket').after!(rules)).toBe('Escreva /painel no canal em que o botão vai ficar.')
  })
  it('o aviso diz o comando do modelo', () => {
    const rules = find('cargo-por-botao').build({ channelId: '', roleId: 'r1' }, [rule()])
    expect(find('cargo-por-botao').after!(rules)).toBe('Escreva /cargos no canal em que o botão vai ficar.')
  })

  // backend/internal/botrules/models_test.go passa este arquivo no validador: modelo que
  // o servidor recusaria não entra. Mudou um modelo? UPDATE_MODELS=1 regrava.
  it('são os mesmos que o servidor confere', () => {
    const file = resolve(__dirname, '../../../../../../../backend/internal/botrules/testdata/modelos.json')
    const id = '3f2c8a50-6f0e-4a57-9d0b-6a1f0d5e7c11'
    const rules = TEMPLATES.flatMap((t) => t.build({ channelId: id, roleId: id }, []))
    // Cada botão ganha um nome fixo, na ordem em que aparece.
    const names = new Map<string, string>()
    const fixed = (id: string): string => {
      if (!names.has(id)) names.set(id, names.size === 0 ? 'botao-exemplo' : `botao-exemplo-${names.size + 1}`)
      return names.get(id)!
    }
    const text = `${JSON.stringify(rules, null, 2).replace(/botao-[0-9a-z]+/g, fixed)}\n`
    if (process.env.UPDATE_MODELS) {
      writeFileSync(file, text)
    }
    expect(readFileSync(file, 'utf8').replaceAll('\r\n', '\n')).toBe(text)
  })
})
