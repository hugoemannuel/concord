import { readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { SOUND_EVENTS } from '../events'
import { DEFAULT_PACK_ID, findPack, packClip, SOUND_PACKS } from './index'
import { natal, NATAL_PACK_ID } from './natal'

const dir = join(__dirname, '../../../../assets/natal/sons')

describe('pacote de sons Natal', () => {
  it('está na lista, logo depois do padrão, com o nome e a descrição aprovados', () => {
    expect(SOUND_PACKS[0].id).toBe(DEFAULT_PACK_ID)
    expect(SOUND_PACKS[1]).toBe(natal)
    expect(findPack(NATAL_PACK_ID)).toBe(natal)
    expect(natal.label).toBe('Natal')
    expect(natal.description).toBe('Sinos, guizos e caixinha de música.')
  })

  it('todo evento tem um clipe gravado, e nenhum arquivo sobra na pasta', () => {
    expect(readdirSync(dir).sort()).toEqual(SOUND_EVENTS.map((e) => `${e}.mp3`).sort())
    for (const event of SOUND_EVENTS) expect(packClip(NATAL_PACK_ID, event), event).toBeTypeOf('function')
  })

  it('os clipes são leves: de 2 KB a 60 KB cada, menos de 500 KB no total', () => {
    const sizes = SOUND_EVENTS.map((e) => statSync(join(dir, `${e}.mp3`)).size)
    for (const [i, size] of sizes.entries()) {
      expect(size, SOUND_EVENTS[i]).toBeGreaterThan(2_000)
      expect(size, SOUND_EVENTS[i]).toBeLessThan(60_000)
    }
    expect(sizes.reduce((a, b) => a + b, 0)).toBeLessThan(500_000)
  })

  it('cada clipe carrega como áudio embutido (data URL), sem passar pela rede', async () => {
    for (const event of ['message', 'ring', 'mute'] as const) {
      const dataUrl = await packClip(NATAL_PACK_ID, event)!()
      expect(dataUrl.startsWith('data:audio/mpeg;base64,'), event).toBe(true)
      expect(dataUrl.length).toBeGreaterThan(3_000)
    }
  })
})
