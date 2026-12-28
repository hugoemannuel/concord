import { micLevel } from './micLevel'

it('micLevel: -60 dB vazio, 0 dB cheio, sem leitura vazio', () => {
  expect([undefined, -Infinity, -90, -60, -30, 0, 5].map((db) => micLevel(db))).toEqual([0, 0, 0, 0, 0.5, 1, 1])
})
