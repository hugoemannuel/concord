import { roomUpdate, roomValue, type RoomMap } from './roomState'

describe('estado por sala', () => {
  const map: RoomMap<string> = { 'channel:a': 'oi' }

  it('sala sem valor devolve o inicial', () => {
    expect(roomValue(map, 'channel:a', '')).toBe('oi')
    expect(roomValue(map, 'channel:b', '')).toBe('')
  })

  it('grava só na sala pedida, com valor ou função do valor atual', () => {
    expect(roomUpdate(map, 'channel:b', '', 'e aí')).toEqual({ 'channel:a': 'oi', 'channel:b': 'e aí' })
    expect(roomUpdate(map, 'channel:a', '', (t) => `${t}!`)).toEqual({ 'channel:a': 'oi!' })
  })

  it('voltar ao inicial tira a sala; sem mudança devolve o mesmo mapa', () => {
    expect(roomUpdate(map, 'channel:a', '', '')).toEqual({})
    expect(roomUpdate(map, 'channel:a', '', 'oi')).toBe(map)
  })
})
