import { commandName, copyOf, freeCommand, newAction, newButtonId, newRule, newTrigger, putRule, withTrigger } from './draft'
import { PLACES, rule } from './ruleFixture'
import { insertAt, variablesFor } from './variables'

describe('rascunho', () => {
  it('começa já com um canal e um cargo do servidor', () => {
    expect(newAction('send_message', PLACES)).toMatchObject({ channel_id: 'c1', content: '' })
    expect(newAction('toggle_role', PLACES)).toEqual({ type: 'toggle_role', role_id: 'r1' })
    expect(newAction('add_role', null)).toEqual({ type: 'add_role', role_id: '' })
    expect(newAction('random_reply', null).options).toHaveLength(2)
    expect(newAction('react', null).emoji).toBe('👍')
    expect(newAction('delete_message', null)).toEqual({ type: 'delete_message' })
    expect(newRule(newTrigger('mention'), newAction('reply', null)).enabled).toBe(true)
  })

  it('o gatilho de botão aponta para um botão que ainda não faz nada', () => {
    const message = rule({
      actions: [{ type: 'dm', content: 'x', components: [{ type: 1, components: [{ type: 2, style: 1, label: 'a', custom_id: 'b1' }] }] }]
    })
    expect(newTrigger('button', [message]).custom_id).toBe('b1')
    expect(newTrigger('button').custom_id).toBe('')
    expect(newButtonId()).not.toBe(newButtonId())
  })

  it('trocar o gatilho tira o que não cabe', () => {
    const command = rule({
      trigger: { type: 'command', name: 'a', description: 'a' },
      conditions: { channel_ids: ['c1'], role_ids: ['r1'], cooldown_seconds: 5 },
      actions: [
        { type: 'reply', content: 'a', ephemeral: true },
        { type: 'send_message', channel_id: 'c1', content: 'b' }
      ]
    })
    const joined = withTrigger(command, newTrigger('member_join'))
    expect(joined.actions.map((a) => a.type)).toEqual(['send_message'])
    expect(joined.conditions).toEqual({ channel_ids: [], role_ids: [], cooldown_seconds: 5 })
    const heard = withTrigger(command, newTrigger('message'))
    expect(heard.actions[0].ephemeral).toBeUndefined()
    expect(heard.conditions.channel_ids).toEqual(['c1'])
    expect(withTrigger(command, newTrigger('button')).actions[0].ephemeral).toBe(true)
  })

  it('põe a regra no lugar dela ou no fim', () => {
    const list = [rule({ id: 'a' }), rule({ id: 'b' })]
    expect(putRule(list, rule({ id: 'b', name: 'x' }))).toMatchObject({ index: 1, rules: [{ id: 'a' }, { name: 'x' }] })
    expect(putRule(list, rule()).index).toBe(2)
    expect(putRule(list, rule({ id: 'sumiu' })).rules).toHaveLength(3)
  })

  it('nome de comando', () => {
    expect(commandName('/Minhas Regras!')).toBe('minhas-regras')
    expect(freeCommand([rule({ trigger: { type: 'command', name: 'gol' } })], 'gol')).toBe('gol2')
  })
})

describe('variáveis', () => {
  const tokens = (...args: Parameters<typeof variablesFor>): string[] => variablesFor(...args).map((v) => v.token)

  it('só as que valem no gatilho', () => {
    expect(tokens({ type: 'schedule', daily_at: '09:00' })).not.toContain('{usuario}')
    expect(tokens({ type: 'message' })).toContain('{mensagem}')
    expect(tokens({ type: 'member_join' })).not.toContain('{mensagem}')
    expect(
      tokens({ type: 'command', name: 'a', options: [{ name: 'premio', description: 'x', type: 'string' }, { name: '', description: '', type: 'string' }] })
    ).toContain('{opcao.premio}')
  })
  it('entra onde está o cursor', () => {
    expect(insertAt('Oi, !', 4, 4, '{usuario}')).toEqual({ text: 'Oi, {usuario}!', caret: 13 })
    expect(insertAt('Oi, fulano!', 4, 10, '{x}').text).toBe('Oi, {x}!')
  })
})

describe('duplicar', () => {
  it('comando e botão ficam por escolher; o id e a falha não vão junto', () => {
    const command = copyOf(rule({ id: 'a', name: 'X', trigger: { type: 'command', name: 'regras', description: 'x' } }))
    expect(command).toMatchObject({ id: undefined, name: '', status: null, trigger: { name: '', description: 'x' } })
    expect(copyOf(rule({ trigger: { type: 'button', custom_id: 'b' } })).trigger.custom_id).toBe('')
    expect(copyOf(rule()).trigger).toEqual({ type: 'member_join' })
  })
})
