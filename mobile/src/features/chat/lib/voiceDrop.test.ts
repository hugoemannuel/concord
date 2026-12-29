import { voiceDropAt } from './voiceDrop'

it('soltar em cima envia, para cima ouve antes, para o lado ou para baixo cancela', () => {
  expect(voiceDropAt(0, 0)).toBe('send')
  expect(voiceDropAt(-60, -40)).toBe('send')
  expect(voiceDropAt(-20, -120)).toBe('review')
  expect(voiceDropAt(-150, -40)).toBe('cancel')
  expect(voiceDropAt(0, 120)).toBe('cancel')
})
