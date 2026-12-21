import { useEffect, useState } from 'react'
import BindingCaptureButton from '../../settings/components/BindingCaptureButton'
import { effectiveBindings } from '../../settings/lib/keybindPrefs'
import { actionForBinding, isMacPlatform } from '../../settings/lib/shortcuts'
import { useKeybindStore } from '../../settings/store/keybindStore'
import { RELEASE_MS_MAX, RELEASE_MS_STEP, talkKeyRefusal } from '../lib/pushToTalk'
import { talkKeyNotes } from '../lib/pushToTalkCopy'
import { usePushToTalkStore } from '../store/pushToTalkStore'
import { useTalkKeyStore } from '../store/talkKeyStore'

/** Aqui a tecla vale mesmo fora de chamada: dá para testar e saber se o hook ligou. */
function useTalkKeyTest(): void {
  useEffect(() => {
    useTalkKeyStore.setState({ testing: true })
    return () => useTalkKeyStore.setState({ testing: false })
  }, [])
}

function TalkKeyTest(): React.JSX.Element {
  const held = useTalkKeyStore((s) => s.held)
  return (
    <p className={`flex items-center gap-2 text-ds-xs ${held ? 'text-success' : 'text-muted'}`}>
      <span
        aria-hidden="true"
        className={`h-2 w-2 shrink-0 rounded-full ${held ? 'bg-success' : 'bg-fg/20'}`}
      />
      {held ? 'Tecla apertada: o microfone abre.' : 'Segure a tecla para testar.'}
    </p>
  )
}

/** Ajustes do apertar para falar: a tecla, onde ela vale e o atraso ao soltar. */
function PushToTalkSettings(): React.JSX.Element {
  const binding = usePushToTalkStore((s) => s.binding)
  const setBinding = usePushToTalkStore((s) => s.setBinding)
  const releaseMs = usePushToTalkStore((s) => s.releaseMs)
  const setReleaseMs = usePushToTalkStore((s) => s.setReleaseMs)
  const hook = useTalkKeyStore((s) => s.hook)
  const [error, setError] = useState<string | null>(null)
  useTalkKeyTest()

  const capture = (key: string): void => {
    const taken = actionForBinding(key, effectiveBindings(useKeybindStore.getState().overrides))
    const conflict = taken && `Essa tecla já é o atalho de "${taken.label}". Escolha outra.`
    const refusal = talkKeyRefusal(key, isMacPlatform()) ?? conflict
    if (refusal) setError(refusal)
    else setBinding(key)
  }
  const notes = talkKeyNotes({
    binding,
    hook,
    desktop: Boolean(window.api?.pushToTalk),
    mac: isMacPlatform()
  })

  return (
    <>
      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <span className="text-ds-sm font-medium text-strong">Tecla para falar</span>
          <BindingCaptureButton
            binding={binding}
            label="Tecla para falar. Clique e aperte a tecla ou o botão do mouse."
            emptyLabel="Escolher tecla"
            onCapture={capture}
            onError={setError}
          />
        </div>
        {error && (
          <p role="alert" className="text-ds-xs text-warning">
            {error}
          </p>
        )}
        {binding && <TalkKeyTest />}
        {notes.map((note) => (
          <p key={note.text} className={`text-ds-xs ${note.warning ? 'text-warning' : 'text-muted'}`}>
            {note.text}
          </p>
        ))}
      </div>
      <label className="flex flex-col gap-1.5">
        <span className="flex items-center justify-between text-ds-sm font-medium text-muted">
          Atraso ao soltar
          <span className="text-strong">{releaseMs} ms</span>
        </span>
        <input
          type="range"
          min={0}
          max={RELEASE_MS_MAX}
          step={RELEASE_MS_STEP}
          value={releaseMs}
          aria-valuetext={`${releaseMs} milissegundos`}
          onChange={(e) => setReleaseMs(Number(e.target.value))}
          className="w-full cursor-pointer accent-brand"
        />
        <span className="text-ds-xs text-muted">
          Quanto o microfone continua aberto depois que você solta, para não cortar o fim da frase.
        </span>
      </label>
    </>
  )
}

export default PushToTalkSettings
