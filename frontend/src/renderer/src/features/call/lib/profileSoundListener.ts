import {
  chooseCallSound,
  otherUserOf,
  soundKindOfEvent,
  type CallSoundUser,
  type CallView,
  type ProfileSoundKind
} from './profileSound'

/** O que os sons do perfil leem e tocam (injetado: os testes não sobem os stores). */
export interface ProfileSoundEventDeps {
  call: () => CallView & { deafened: boolean }
  meId: () => string | undefined
  /** Eu silenciei essa pessoa. */
  isMuted: (userId: string) => boolean
  /** Volume da mesa de áudio. */
  volume: () => number
  apiBase: string
  /** Toca o clipe; false se não deu (não carregou, formato, autoplay). */
  playClip: (src: string, volume: number) => Promise<boolean>
  /** O som sintetizado padrão do tipo ("alguém entrou", "alguém saiu"). */
  playDefault: (kind: ProfileSoundKind) => void
}

/** O mínimo para tocar um som do perfil (a prévia e a minha entrada não leem a call). */
export type ProfileSoundDeps = Pick<
  ProfileSoundEventDeps,
  'isMuted' | 'volume' | 'apiBase' | 'playClip' | 'playDefault'
>

/** O som da pessoa ou, sem ele (ou se falhar), o padrão do tipo. */
export async function playProfileSound(
  kind: ProfileSoundKind,
  user: CallSoundUser,
  deps: ProfileSoundDeps,
  deafened: boolean
): Promise<void> {
  const sound = chooseCallSound(kind, user, {
    deafened,
    locallyMuted: deps.isMuted(user.id),
    volume: deps.volume(),
    apiBase: deps.apiBase
  })
  if (sound.kind === 'custom' && (await deps.playClip(sound.src, sound.volume))) return
  deps.playDefault(kind)
}

/**
 * call:joined / call:left de outra pessoa na minha call: toca o som dela. Chega
 * depois do callStore (ver onWsEvent), que já tirou quem saiu da lista: o som
 * vem do próprio evento.
 */
export async function handleProfileSoundEvent(
  event: { type: string; payload: unknown },
  deps: ProfileSoundEventDeps
): Promise<void> {
  const kind = soundKindOfEvent(event.type)
  if (!kind) return
  const call = deps.call()
  const user = otherUserOf(event, event.type, call, deps.meId())
  if (user) await playProfileSound(kind, user, deps, call.deafened)
}
