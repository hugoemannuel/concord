import { CALL_ROOM_OPTIONS } from './roomOptions'

describe('CALL_ROOM_OPTIONS', () => {
  it('cada câmera desce na camada do tamanho do quadro, não sempre em 720p (4G não engasga)', () => {
    expect(CALL_ROOM_OPTIONS.adaptiveStream).toBe(true)
  })

  it('camada que ninguém assiste para de ser codificada e enviada (como no desktop)', () => {
    expect(CALL_ROOM_OPTIONS.dynacast).toBe(true)
  })
})
