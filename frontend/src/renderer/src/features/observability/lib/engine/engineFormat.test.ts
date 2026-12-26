import { describe, expect, it } from 'vitest'
import type { EngineRow } from '../../api/engine/engineReport'
import { COMPARISON, fallsLabel, mainGap, noteCells } from './engineFormat'
import { engineRow } from './engineRow.fakes'

const cell = (label: string, row: EngineRow): string | undefined =>
  COMPARISON.find((line) => line.label === label)?.value(row)

describe('engineFormat', () => {
  it('quantas lives o motor nativo não segurou; no Chromium não se aplica', () => {
    expect(fallsLabel(engineRow({ lives: 40, falls: 3 }))).toBe('3 de 40 (8%)')
    expect(fallsLabel(engineRow({ lives: 0, falls: 0 }))).toBe('—')
    expect(fallsLabel(engineRow({ engine: 'chromium', lives: 9 }))).toBe('—')
  })

  it('perda pequena aparece com uma casa; sem medida, travessão', () => {
    expect(cell('Quadros perdidos no codificador', engineRow({ drop_encode_ratio: 0.004 }))).toBe(
      '0,4%'
    )
    expect(cell('Quadros perdidos no codificador', engineRow({ drop_encode_ratio: null }))).toBe(
      '—'
    )
    expect(cell('Tempo até começar (mediana)', engineRow({ start_ms: 1840 }))).toBe('1,8 s')
    expect(cell('Codificador, por quadro', engineRow({ codec_ms: 4.17 }))).toBe('4,2 ms')
  })

  it('o que mais tirou fps, sem contar o que não é defeito', () => {
    const gaps = { ok: 0.5, parada: 0.3, fonte: 0.05, encoder: 0.1, rede: 0.05 }
    expect(mainGap(engineRow({ gaps }))).toBe('Codificador 10%')
    expect(mainGap(engineRow({ gaps: { ok: 0.7, parada: 0.3 } }))).toBe('—')
    expect(mainGap(engineRow({ gaps: {} }))).toBe('—')
  })

  it('os motivos em português; o que não conheço fica como veio', () => {
    const note = { lives: 2, people: 1 }
    expect(
      noteCells({ ...note, type: 'motor_caiu', what: 'no ar', reason: 'encoder_failed' })
    ).toEqual(['Live caiu para o Chromium', 'No ar', 'O codificador ou a placa falhou'])
    expect(
      noteCells({ ...note, type: 'motor_nao_usado', what: 'falhou antes', reason: '' })
    ).toEqual(['Live foi direto pelo Chromium', '—', 'O motor já tinha falhado antes'])
    expect(
      noteCells({
        ...note,
        type: 'encoder_recusado',
        what: 'NVENC H.264 1920x1080@60',
        reason: 'nenhum quadro'
      })
    ).toEqual(['Placa recusou o codificador', 'NVENC H.264 1920x1080@60', 'nenhum quadro'])
  })
})
