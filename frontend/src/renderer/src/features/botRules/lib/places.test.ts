import { describe, expect, it } from 'vitest'
import type { Channel } from '../../servers/api/channels'
import type { Role } from '../../servers/lib/permissions'
import { channelLabel, placesOf, roleLabel } from './places'

const channel = (over: Partial<Channel>): Channel => ({ id: 'c', name: 'c', type: 'text', ...over }) as Channel
const role = (over: Partial<Role>): Role => ({ id: 'r', name: 'r', position: 1, color: null, ...over }) as Role

describe('canais e cargos que uma regra pode usar', () => {
  it('deixa de fora onde o bot não escreve e o cargo que ele não dá', () => {
    const places = placesOf(
      { id: 's', name: 'S' },
      [channel({ id: 'a', name: 'geral' }), channel({ type: 'voice' }), channel({ is_system: true }), channel({ age_restricted: true })],
      [role({ is_default: true }), role({ is_system: true }), role({ id: 'outro', bot_id: 'b', position: 2 }), role({ id: 'baixo' }), role({ id: 'alto', position: 5 }), role({ id: 'meu', bot_id: 'eu', position: 3 })],
      'eu'
    )
    expect(places.channels).toEqual([{ id: 'a', name: 'geral' }])
    expect(places.roles.map((r) => r.id)).toEqual(['alto', 'baixo'])
    expect(places.botRole).toEqual({ id: 'meu', position: 3 })
    expect(places.roleOrder).toEqual(['alto', 'meu', 'outro', 'baixo'])
    expect(channelLabel(places, 'a')).toBe('#geral')
    expect(roleLabel(places, 'x')).toContain('não está neste servidor')
    expect(channelLabel(null, undefined)).toBe('um canal')
  })
})
