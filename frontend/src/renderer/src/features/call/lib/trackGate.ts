import { followTalk } from './talkGate'

// O portão do apertar para falar sem AudioContext (ADR 0110), para o microfone
// cru: corta na própria faixa. O mudo manual já escreve em `enabled` (o store na
// faixa dele, o LiveKit na cópia publicada), então `enabled` passa a guardar só o
// que o mudo pediu, e o navegador recebe "mudo liberado E portão aberto". Um não
// desfaz o outro, nem por um instante.

/** Lê e escreve o `enabled` de verdade (o do protótipo), por baixo do nosso. */
function native(track: MediaStreamTrack): { get: () => boolean; set: (on: boolean) => void } {
  const prototype = Object.getPrototypeOf(track) as object
  return {
    get: () => Reflect.get(prototype, 'enabled', track) as boolean,
    set: (on) => void Reflect.set(prototype, 'enabled', on, track)
  }
}

/** Liga o portão nas faixas (e nas cópias delas); devolve o "parar", que as deixa fechadas. */
export function gateTracks(tracks: MediaStreamTrack[]): () => void {
  const updates: (() => void)[] = []
  let open = false
  let closing: ReturnType<typeof setTimeout> | undefined

  const gate = (track: MediaStreamTrack, allowed: boolean): MediaStreamTrack => {
    const real = native(track)
    const makeClone = track.clone
    /** O que o mudo manual pediu. */
    let wanted = allowed
    const update = (): void => real.set(wanted && open)
    Object.defineProperties(track, {
      enabled: {
        configurable: true,
        get: () => wanted,
        set: (on: boolean) => {
          wanted = on
          update()
        }
      },
      // A sala recebe uma cópia (MicPublisher): ela segue o mesmo portão.
      clone: { configurable: true, value: () => gate(makeClone.call(track), wanted) }
    })
    updates.push(update)
    update()
    return track
  }
  const setOpen = (next: boolean): void => {
    open = next
    updates.forEach((update) => update())
  }

  const talk = followTalk((next, closeDelay) => {
    clearTimeout(closing)
    if (next || closeDelay === 0) setOpen(next)
    else closing = setTimeout(() => setOpen(false), closeDelay * 1000)
  })
  open = talk.open
  tracks.forEach((track) => gate(track, native(track).get()))
  return () => {
    talk.stop()
    clearTimeout(closing)
    setOpen(false)
  }
}
