import { badgeDurationMs, canTrigger, normalizeSearch, shouldPlay, soundboardLayout } from './soundboardRules'

const sound = (id: string, name: string, server_id = 's1') => ({ id, name, server_id, emoji: null, duration_ms: 1000 })

describe('shouldPlay', () => {
  it('toca com volume e sem nada silenciado', () => {
    expect(shouldPlay({ deafened: false, localMuted: false, volume: 0.8 })).toBe(true)
  })
  it('não toca ensurdecido, com a pessoa silenciada ou volume 0', () => {
    expect(shouldPlay({ deafened: true, localMuted: false, volume: 0.8 })).toBe(false)
    expect(shouldPlay({ deafened: false, localMuted: true, volume: 0.8 })).toBe(false)
    expect(shouldPlay({ deafened: false, localMuted: false, volume: 0 })).toBe(false)
  })
})

describe('badgeDurationMs', () => {
  it('limita entre 0,5 s e 16 s e soma 350 ms', () => {
    expect(badgeDurationMs(2000)).toBe(2350)
    expect(badgeDurationMs(100)).toBe(850)
    expect(badgeDurationMs(60_000)).toBe(16_350)
    expect(badgeDurationMs(0)).toBe(3350)
  })
})

describe('canTrigger', () => {
  const ok = { phase: 'active', kind: 'channel', callId: 'c1', muted: false, deafened: false } as const
  it('só em chamada de canal ativa e sem mudo', () => {
    expect(canTrigger(ok)).toBe('ok')
    expect(canTrigger({ ...ok, kind: 'dm' })).toBe('no-call')
    expect(canTrigger({ ...ok, phase: 'connecting' })).toBe('no-call')
    expect(canTrigger({ ...ok, callId: null })).toBe('no-call')
    expect(canTrigger({ ...ok, muted: true })).toBe('muted')
    expect(canTrigger({ ...ok, deafened: true })).toBe('muted')
  })
})

describe('normalizeSearch', () => {
  it('ignora acento e maiúscula', () => {
    expect(normalizeSearch('Ação')).toBe('acao')
  })
})

describe('soundboardLayout', () => {
  const groups = [
    { server_id: 's1', server_name: 'Um', sounds: [sound('a', 'Aplausos'), sound('b', 'Buzina')] },
    { server_id: 's2', server_name: 'Dois', sounds: [sound('c', 'Corneta', 's2')] }
  ]

  it('servidor da chamada primeiro e favorito não se repete na seção', () => {
    const layout = soundboardLayout({ groups, favorites: [sound('b', 'Buzina')], callServerId: 's2', search: '' })
    expect(layout.favorites.map((f) => f.id)).toEqual(['b'])
    expect(layout.sections.map((s) => s.serverId)).toEqual(['s2', 's1'])
    expect(layout.sections[1].sounds.map((s) => s.id)).toEqual(['a'])
  })

  it('os sons padrão da Salinha (primeiros na lista do servidor) ficam logo depois do servidor da chamada', () => {
    const withDefaults = [{ server_id: 'salinha', server_name: 'Salinha', sounds: [sound('g', 'Grilo', 'salinha')] }, ...groups]
    const layout = soundboardLayout({ groups: withDefaults, favorites: [], callServerId: 's2', search: '' })
    expect(layout.sections.map((s) => s.serverName)).toEqual(['Dois', 'Salinha', 'Um'])
  })

  it('busca filtra favoritos e seções e some com a seção vazia', () => {
    const layout = soundboardLayout({ groups, favorites: [sound('b', 'Buzina')], callServerId: 's1', search: 'córn' })
    expect(layout.favorites).toEqual([])
    expect(layout.sections.map((s) => s.serverId)).toEqual(['s2'])
  })
})
