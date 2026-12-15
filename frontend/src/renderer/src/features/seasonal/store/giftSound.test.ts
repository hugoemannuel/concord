import { beforeEach, describe, expect, it, vi } from 'vitest'

const clips = vi.hoisted(() => ({ playClip: vi.fn(() => Promise.resolve(true)) }))
vi.mock('../../appsounds/lib/clipPlayer', () => clips)
const call = vi.hoisted(() => ({ deafened: false }))
vi.mock('../../call/store/callStore', () => ({ useCallStore: { getState: () => call } }))

import { useAppSoundsStore } from '../../appsounds/store/appSoundsStore'
import { useThemeStore } from '../../settings/store/themeStore'
import { useNatalPrefsStore } from './natalPrefsStore'
import { playGiftPop } from './giftSound'

beforeEach(() => {
  vi.clearAllMocks()
  call.deafened = false
  useThemeStore.setState({ theme: 'natal', preference: 'natal', seasonal: true, natalAvailable: true })
  useNatalPrefsStore.setState({ snow: true, sounds: true, fun: true })
  useAppSoundsStore.setState({ settings: { pack: 'salinha', volume: 80, events: {} } })
})

describe('som do presente estourando', () => {
  it('toca o estouro no volume dos sons do app', () => {
    playGiftPop()
    expect(clips.playClip).toHaveBeenCalledWith('natal-presente', 'natal:estouro', 0.8, expect.any(Function))
  })

  it('o clipe vem embutido no app (data URL de áudio)', async () => {
    playGiftPop()
    const load = (clips.playClip.mock.calls[0] as unknown as [string, string, number, () => Promise<string>])[3]
    expect((await load()).startsWith('data:audio/mpeg;base64,')).toBe(true)
  })

  it('fica calado com "Sons de Natal" desligado, volume zero, ensurdecido ou fora do tema', () => {
    useNatalPrefsStore.setState({ sounds: false })
    playGiftPop()
    useNatalPrefsStore.setState({ sounds: true })
    useAppSoundsStore.setState({ settings: { pack: 'salinha', volume: 0, events: {} } })
    playGiftPop()
    useAppSoundsStore.setState({ settings: { pack: 'salinha', volume: 80, events: {} } })
    call.deafened = true
    playGiftPop()
    call.deafened = false
    useThemeStore.setState({ theme: 'midnight', preference: 'midnight', seasonal: false })
    playGiftPop()
    expect(clips.playClip).not.toHaveBeenCalled()
  })
})
