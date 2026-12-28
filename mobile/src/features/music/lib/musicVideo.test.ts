import { videoSyncAction, videoTargetSec } from './musicVideo'

it('o vídeo segue o relógio do servidor, com o atraso do áudio da chamada', () => {
  expect(videoTargetSec(10_000, 500, 20_000)).toBe(10.25)
})

it('alinhado não mexe; pouco fora acelera ou freia; muito fora pula', () => {
  expect(videoSyncAction(10, 10.05)).toEqual({ kind: 'none' })
  expect(videoSyncAction(10, 10.5)).toEqual({ kind: 'rate', rate: 1.05 })
  expect(videoSyncAction(10, 9.5)).toEqual({ kind: 'rate', rate: 0.95 })
  expect(videoSyncAction(10, 40)).toEqual({ kind: 'seek', to: 40 })
})
