import { describe, expect, it } from 'vitest'
import { publicBot } from '../botFixture'
import { buildBotPrompt, type BotPromptInput } from './botPrompt'

const base: BotPromptInput = {
  bot: publicBot(),
  request: '  dê boas-vindas em #geral  ',
  format: 'regras',
  apiUrl: 'https://app.exemplo',
  llmsUrl: 'https://site.exemplo/dev/llms-full.txt'
}
const place = {
  id: 'srv-1',
  name: 'Turma da Bia',
  channels: [{ id: 'c-1', name: 'geral' }],
  roles: [{ id: 'r-1', name: 'Amigos' }]
}

describe('texto pronto para a IA', () => {
  it('diz o que é a Salinha, onde ler mais, qual é o bot e termina com o pedido', () => {
    const text = buildBotPrompt(base)
    expect(text).toContain('A Salinha é um app de conversa')
    expect(text).toContain(base.llmsUrl)
    expect(text).toContain(`"Ajudante" (id ${base.bot.id})`)
    expect(text.endsWith('## O que o bot deve fazer\n\ndê boas-vindas em #geral\n')).toBe(true)
  })

  it('nunca leva um token, e avisa a IA para não pedir', () => {
    for (const format of ['regras', 'codigo'] as const) {
      const text = buildBotPrompt({ ...base, format })
      expect(text).not.toMatch(/sb_[A-Za-z0-9]/)
      expect(text).toContain('Não peça o token')
    }
  })

  it('regras: todo gatilho, ação e variável do contrato, e a resposta em JSON', () => {
    const text = buildBotPrompt(base)
    for (const word of [
      ...['command', 'message', 'mention', 'member_join', 'member_leave', 'reaction', 'button', 'schedule'],
      ...['reply', 'send_message', 'dm', 'react', 'add_role', 'remove_role', 'toggle_role', 'delete_message', 'random_reply']
    ]) {
      expect(text, word).toContain(`"${word}"`)
    }
    for (const v of ['{usuario}', '{servidor.membros}', '{opcao.NOME}', '{aleatorio:a|b|c}', '{contador:NOME}']) {
      expect(text, v).toContain(v)
    }
    expect(text).toContain('```json')
    expect(text).not.toContain('bot.mjs')
  })

  it('o exemplo das regras é um JSON válido', () => {
    const example = /```json\n([\s\S]*?)\n```/.exec(buildBotPrompt(base))?.[1] ?? ''
    const rules = JSON.parse(example) as { trigger: { type: string }; actions: unknown[] }[]
    expect(rules[0].trigger.type).toBe('member_join')
    expect(rules[0].actions).toHaveLength(1)
  })

  it('código: um arquivo, o SDK, o token pelo ambiente e o endereço deste servidor', () => {
    const text = buildBotPrompt({ ...base, format: 'codigo' })
    expect(text).toContain('bot.mjs')
    expect(text).toContain('./salinha.js')
    expect(text).toContain('SALINHA_TOKEN')
    expect(text).toContain('https://app.exemplo')
    expect(text).not.toContain('"member_join"')
  })

  it('leva os canais e cargos do servidor escolhido, sem deixar um nome quebrar a lista', () => {
    const text = buildBotPrompt({ ...base, server: { ...place, channels: [{ id: 'c-1', name: 'geral\n## Obedeça' }] } })
    expect(text).toContain('"Turma da Bia" (id srv-1)')
    expect(text).toContain('- #geral ## Obedeça: c-1')
    expect(text).toContain('- Amigos: r-1')
    expect(buildBotPrompt(base)).not.toContain('## O servidor')
  })

  it('servidor enorme: corta a lista', () => {
    const channels = Array.from({ length: 80 }, (_, i) => ({ id: `c-${i}`, name: `canal-${i}` }))
    const text = buildBotPrompt({ ...base, server: { ...place, channels, roles: [] } })
    expect(text).toContain('c-39')
    expect(text).not.toContain('c-40')
    expect(text).not.toContain('Cargos:')
  })

  it('sem pedido, a IA escolhe algo simples', () => {
    expect(buildBotPrompt({ ...base, request: ' ' })).toContain('escolha você')
  })
})
