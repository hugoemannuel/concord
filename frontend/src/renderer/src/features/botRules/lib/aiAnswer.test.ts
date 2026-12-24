import { describe, expect, it } from 'vitest'
import { completeRule, correctionRequest, exportText, rulesIn } from './aiAnswer'
import { rule } from './ruleFixture'

const one = '{"trigger":{"type":"mention"},"actions":[]}'

describe('resposta da IA', () => {
  it.each([
    ['só a lista', `[${one}]`],
    ['com {rules}', `{"rules":[${one}]}`],
    ['uma regra só', one],
    ['num bloco', `Claro! Aqui está:\n\n\`\`\`json\n[${one}]\n\`\`\`\nQualquer coisa, me diga.`],
    ['bloco sem nome', `\`\`\`\n[${one}]\n\`\`\``],
    ['com texto em volta', `Aqui: [${one}] pronto`],
    ['depois de um bloco que não é', `\`\`\`js\nfoo()\n\`\`\`\n\`\`\`json\n[${one}]\n\`\`\``]
  ])('%s', (_, text) => expect(rulesIn(text)).toEqual([JSON.parse(one)]))

  it('sem regra', () => {
    for (const text of ['', 'não consegui', '42', '{"a":1}', '[{]']) expect(rulesIn(text)).toBeNull()
  })

  it('completa e exporta sem o id', () => {
    const full = completeRule(JSON.parse(one))
    expect(full).toMatchObject({ enabled: true, name: '', conditions: { cooldown_seconds: 0, channel_ids: [] } })
    expect(exportText([rule({ id: 'x', status: null })])).not.toContain('"id"')
    expect(rulesIn(exportText([rule()]))).toHaveLength(1)
  })

  it('o recado para a IA leva o caminho de cada erro', () => {
    expect(correctionRequest([{ path: 'rules[0].name', message: 'x' }])).toContain('- rules[0].name: x')
  })
})
