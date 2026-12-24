import { describe, expect, it } from 'vitest'
import { promptServer } from './promptServer'

describe('o servidor no texto da IA', () => {
  it('leva canais de texto abertos e cargos de gente; o canal privado fica de fora', () => {
    const roles = [
      { id: 'todos', name: '@everyone', is_default: true },
      { id: 'bots', name: 'Bots', is_system: true },
      { id: 'do-bot', name: 'Ajudante', bot_id: 'b' },
      { id: 'amigos', name: 'Amigos' }
    ]
    const channels = [
      { id: 'geral', name: 'geral', type: 'text' },
      { id: 'voz', name: 'Call', type: 'voice' },
      { id: 'staff', name: 'staff', type: 'text', overwrites: [{ target_type: 'role', target_id: 'todos', allow: 0, deny: 1 }] }
    ]
    expect(promptServer({ id: 's', name: 'Turma' }, channels as never, roles as never)).toEqual({
      id: 's',
      name: 'Turma',
      channels: [{ id: 'geral', name: 'geral' }],
      roles: [{ id: 'amigos', name: 'Amigos' }]
    })
  })
})
