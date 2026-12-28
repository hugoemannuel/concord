import { describe, expect, it } from 'vitest'
import type { RuleAction, Trigger } from '../api/rules'
import { rule } from './ruleFixture'
import { actionsPhrase, buttonName, joinWords, orphanButtons, triggerPhrase } from './phrase'
import { PLACES } from './ruleFixture'

const when = (trigger: Trigger): string => triggerPhrase(trigger)
const doing = (...actions: RuleAction[]): string => actionsPhrase(actions, PLACES)

describe('a regra em frase', () => {
  it('diz o gatilho', () => {
    expect(when({ type: 'member_join' })).toBe('Quando alguém entrar')
    expect(when({ type: 'command', name: 'regras' })).toBe('Quando alguém usar /regras')
    expect(when({ type: 'message', match: 'equals', text: 'bom dia' })).toBe('Quando alguém escrever só “bom dia”')
    expect(when({ type: 'message', match: 'starts_with', text: '!' })).toBe('Quando uma mensagem começar com “!”')
    expect(when({ type: 'reaction', emoji: '👍' })).toBe('Quando alguém reagir com 👍')
    expect(when({ type: 'reaction', emoji: '<:abc>' })).toBe('Quando alguém reagir com um emoji do servidor')
  })

  it('diz o horário', () => {
    expect(when({ type: 'schedule', daily_at: '09:00' })).toBe('Todo dia às 09:00')
    expect(when({ type: 'schedule', daily_at: '18:00', weekdays: [4] })).toBe('Toda quinta às 18:00')
    expect(when({ type: 'schedule', daily_at: '18:00', weekdays: [6] })).toBe('Todo sábado às 18:00')
    expect(when({ type: 'schedule', daily_at: '18:00', weekdays: [1, 3, 5] })).toBe('Toda segunda, quarta e sexta às 18:00')
    expect(when({ type: 'schedule', every_minutes: 30 })).toBe('A cada 30 minutos')
    expect(when({ type: 'schedule', every_minutes: 60 })).toBe('A cada 1 hora')
    expect(when({ type: 'schedule', every_minutes: 2880 })).toBe('A cada 2 dias')
  })

  it('diz o que o bot faz, com os nomes do servidor', () => {
    expect(doing({ type: 'send_message', channel_id: 'c1' })).toBe('mande uma mensagem em #geral')
    expect(doing({ type: 'send_message', channel_id: 'x' })).toContain('não está neste servidor')
    expect(doing({ type: 'reply', ephemeral: true }, { type: 'add_role', role_id: 'r1' }, { type: 'react', emoji: '🎉' })).toBe(
      'responda só para a pessoa, dê o cargo Vip e reaja com 🎉'
    )
    expect(doing({ type: 'random_reply', options: ['a', 'b'] })).toBe('responda com uma de 2 frases')
    expect(actionsPhrase([{ type: 'toggle_role' }], null)).toBe('dê ou tire um cargo')
    expect(doing({ type: 'open_ticket' }, { type: 'close_ticket' })).toBe('abra um ticket e feche o ticket')
  })

  it('junta palavras', () => {
    expect([joinWords([]), joinWords(['a']), joinWords(['a', 'b'], 'ou')]).toEqual(['', 'a', 'a ou b'])
  })
})

describe('botões', () => {
  const message = rule({
    actions: [
      {
        type: 'send_message',
        channel_id: 'c1',
        content: 'x',
        components: [
          {
            type: 1,
            components: [
              { type: 2, style: 1, label: 'Quero', custom_id: 'b1' },
              { type: 2, style: 5, label: 'Site', url: 'https://a.com' },
              { type: 2, style: 2, emoji: '🎮', custom_id: 'b2' }
            ]
          }
        ]
      }
    ]
  })
  const handler = rule({ trigger: { type: 'button', custom_id: 'b1' } })

  it('chama o botão pelo que está escrito nele', () => {
    expect(triggerPhrase(handler.trigger, [message, handler])).toBe('Quando alguém tocar no botão “Quero”')
    expect(buttonName([message], 'b2')).toBe('🎮')
    expect(buttonName([], 'solto')).toBe('solto')
  })

  it('o botão que sumiu não mostra o id inventado', () => {
    expect(triggerPhrase({ type: 'button', custom_id: 'botao-0a1b' }, [])).toBe('Quando alguém tocar num botão que não existe mais')
    expect(triggerPhrase({ type: 'button', custom_id: '' }, [])).toBe('Quando alguém tocar num botão')
    expect(triggerPhrase({ type: 'button', custom_id: 'quero' }, [])).toBe('Quando alguém tocar no botão “quero”')
  })

  it('o de link não dispara regra, mesmo guardando o id de antes', () => {
    const link = rule({ actions: [{ type: 'dm', content: 'x', components: [{ type: 1, components: [{ type: 2, style: 5, url: 'https://a.com', custom_id: 'b9' }] }] }] })
    expect(orphanButtons([link])).toEqual([])
  })

  it('acha os que não fazem nada', () => {
    expect(orphanButtons([message, handler, message]).map((b) => b.custom_id)).toEqual(['b2'])
  })
})
