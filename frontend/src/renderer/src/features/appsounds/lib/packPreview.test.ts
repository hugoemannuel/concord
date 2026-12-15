import { describe, expect, it, vi } from 'vitest'
import { previewPack } from './packPreview'
import { SOUND_PACKS, type SoundPack } from './packs'

const load = (): Promise<string> => Promise.resolve('data:audio/mpeg;base64,AAAA')
const sinteticos = SOUND_PACKS[0]
const gravado: SoundPack = { ...sinteticos, id: 'teste-gravado', clips: { mention: load } }

function deps(clipOk = true): { playNotes: ReturnType<typeof vi.fn>; playClip: ReturnType<typeof vi.fn> } {
  return { playNotes: vi.fn(), playClip: vi.fn(() => Promise.resolve(clipOk)) }
}

describe('prévia do pacote de sons', () => {
  it('pacote sintetizado: toca as notas da menção no volume escolhido', () => {
    const d = deps()
    previewPack(sinteticos, 0.5, d)
    expect(d.playNotes).toHaveBeenCalledWith(sinteticos.sounds.mention, { gain: 0.5 })
    expect(d.playClip).not.toHaveBeenCalled()
  })

  it('pacote com clipe: toca o clipe da menção', async () => {
    const d = deps()
    previewPack(gravado, 1.2, d)
    expect(d.playClip).toHaveBeenCalledWith('preview', 'pack:teste-gravado:mention', 1.2, load)
    await Promise.resolve()
    expect(d.playNotes).not.toHaveBeenCalled()
  })

  it('clipe que não toca: as notas do pacote', async () => {
    const d = deps(false)
    previewPack(gravado, 1, d)
    await vi.waitFor(() => expect(d.playNotes).toHaveBeenCalledWith(gravado.sounds.mention, { gain: 1 }))
  })
})
