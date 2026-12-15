import type { Note, SoundHandler } from '../../call/lib/sounds'
import { resolveSound, type AppSoundSettings, type CustomSounds } from './choice'
import { isSoundEvent } from './events'
import type { ClipLoader } from './packs'

export interface AppSoundHandlerDeps {
  read: () => { settings: AppSoundSettings; custom: CustomSounds }
  /** API_BASE_URL (o áudio próprio vem do servidor). */
  apiBase: string
  playNotes: (notes: Note[], opts: { gain: number }) => void
  /** Resolve false quando não deu para tocar o arquivo (`load`: clipe que vem no app). */
  playClip: (key: string, src: string, gain: number, load?: ClipLoader) => Promise<boolean>
  stopClip: (key: string) => void
}

/**
 * O handler do playSound (call/lib/sounds): troca os sons trocáveis pelo que
 * a pessoa escolheu. Os portões de antes (Não perturbe, silenciar servidor,
 * ensurdecido...) já decidiram que é para tocar; aqui só se escolhe o quê.
 */
export function createAppSoundHandler(deps: AppSoundHandlerDeps): SoundHandler {
  /** Arquivo de áudio (o da pessoa ou o do pacote); se não tocar, as notas de reserva. */
  const playFile = (name: string, src: string, gain: number, fallback: Note[], load?: ClipLoader): void => {
    const started = load ? deps.playClip(name, src, gain, load) : deps.playClip(name, src, gain)
    void started.then((ok) => {
      if (!ok) deps.playNotes(fallback, { gain })
    })
  }
  return {
    play: (name) => {
      if (!isSoundEvent(name)) return false
      const { settings, custom } = deps.read()
      const sound = resolveSound(name, settings, custom, deps.apiBase)
      if (sound.kind === 'notes') deps.playNotes(sound.notes, { gain: sound.gain })
      if (sound.kind === 'file') playFile(name, sound.src, sound.gain, sound.fallback)
      if (sound.kind === 'clip') playFile(name, sound.key, sound.gain, sound.fallback, sound.load)
      return true
    },
    stop: (name) => deps.stopClip(name)
  }
}
