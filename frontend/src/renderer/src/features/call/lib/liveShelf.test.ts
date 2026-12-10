import { describe, expect, it } from 'vitest'
import { liveCounts, splitStageScreens } from './liveShelf'
import type { ScreenEntry } from './screenWatch'

const live = (userId: string, watching: boolean, local = false): ScreenEntry => ({
  userId,
  stream: null,
  local,
  watching
})

describe('splitStageScreens', () => {
  it('no palco só as assistidas; as outras vão para a faixa', () => {
    const { stage, shelf } = splitStageScreens(
      [live('ana', true), live('bia', false), live('caio', true)],
      false
    )
    expect(stage.map((s) => s.userId)).toEqual(['ana', 'caio'])
    expect(shelf.map((s) => s.userId)).toEqual(['bia'])
  })

  it('sem nenhuma assistida nem câmera, todas ficam grandes no palco', () => {
    const { stage, shelf } = splitStageScreens([live('ana', false), live('bia', false)], false)
    expect(stage.map((s) => s.userId)).toEqual(['ana', 'bia'])
    expect(shelf).toEqual([])
  })

  it('com câmera no palco, as não assistidas vão para a faixa', () => {
    const { stage, shelf } = splitStageScreens([live('ana', false)], true)
    expect(stage).toEqual([])
    expect(shelf.map((s) => s.userId)).toEqual(['ana'])
  })

  it('a minha tela conta como assistida', () => {
    const { stage, shelf } = splitStageScreens([live('eu', true, true), live('ana', false)], false)
    expect(stage.map((s) => s.userId)).toEqual(['eu'])
    expect(shelf.map((s) => s.userId)).toEqual(['ana'])
  })
})

describe('liveCounts', () => {
  it('conta só as lives dos outros', () => {
    expect(liveCounts([live('eu', true, true), live('ana', true), live('bia', false)])).toEqual({
      watched: 1,
      total: 2
    })
  })
})
