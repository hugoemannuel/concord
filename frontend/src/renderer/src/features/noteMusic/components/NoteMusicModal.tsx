import { useRef } from 'react'
import Button from '../../../shared/ui/Button'
import { MusicNoteIcon, PauseIcon, PlayIcon } from '../../../shared/ui/icons'
import Modal from '../../../shared/ui/Modal'
import { charCount, MAX_STATUS_TEXT } from '../../profile/lib/profileValidation'
import { sanitizeNoteInput } from '../../profile/lib/noteEditor'
import { Field, inputClass } from '../../settings/components/profile/ProfileField'
import { useNoteMusicEditing, type NoteMusicEditing, type NoteMusicStep } from '../hooks/useNoteMusicEditing'
import { MAX_MUSIC_TITLE } from '../lib/noteMusic'
import type { NoteMusicTarget } from '../lib/target'
import ClipSliders from './ClipSliders'

const STEP_TEXT: Record<Exclude<NoteMusicStep, null>, string> = {
  opening: 'Abrindo a música…',
  cutting: 'Cortando o trecho…',
  sending: 'Enviando…'
}

function SongPicker({ editing }: { editing: NoteMusicEditing }): React.JSX.Element {
  const input = useRef<HTMLInputElement>(null)
  const { song, step } = editing
  return (
    <div className="flex min-w-0 items-center gap-3">
      <Button
        type="button"
        variant="secondary"
        icon={MusicNoteIcon}
        disabled={step !== null}
        className="shrink-0"
        onClick={() => input.current?.click()}
      >
        {song ? 'Trocar arquivo' : 'Escolher arquivo'}
      </Button>
      {song && <span className="min-w-0 truncate text-ds-xs text-muted">{song.name}</span>}
      <input
        ref={input}
        type="file"
        accept="audio/*,application/ogg,.mp3,.m4a,.mp4,.aac,.wav,.ogg,.oga,.opus,.flac,.webm"
        className="hidden"
        aria-label="Arquivo da música"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void editing.pick(file)
        }}
      />
    </div>
  )
}

/** O trecho e o nome: só depois de escolher o arquivo. */
function SongFields({ editing }: { editing: NoteMusicEditing }): React.JSX.Element | null {
  const { song, range, move, title, setTitle, titleError, previewing, preview, step } = editing
  if (!song) return null
  return (
    <>
      <ClipSliders songMs={song.durationMs} range={range} disabled={step !== null} onMove={move} />
      <Button
        type="button"
        size="sm"
        variant="ghost"
        icon={previewing ? PauseIcon : PlayIcon}
        disabled={step !== null}
        className="self-start"
        onClick={preview}
      >
        {previewing ? 'Parar' : 'Ouvir trecho'}
      </Button>
      <Field label="Nome da música" error={titleError} counter={{ used: charCount(title), max: MAX_MUSIC_TITLE }}>
        <input
          value={title}
          disabled={step !== null}
          onChange={(e) => setTitle(e.target.value)}
          className={inputClass}
          aria-label="Nome da música"
        />
      </Field>
    </>
  )
}

/**
 * Escolher a música da nota: o arquivo, o trecho de até 30 s, o nome e o texto.
 * Sem <form>: a janela abre por cima do editor da nota, e o envio subiria para
 * o formulário dele.
 */
export default function NoteMusicModal({
  target,
  onClose
}: {
  target: NoteMusicTarget
  onClose: () => void
}): React.JSX.Element {
  const editing = useNoteMusicEditing(target, onClose)
  const { step, error, text, setText, textError } = editing
  return (
    <Modal open title="Música na nota" onClose={step ? undefined : onClose}>
      <div className="flex min-w-0 flex-col gap-4">
        <p className="text-ds-sm text-muted">
          Escolha um áudio e um trecho de até 30 segundos. Só o trecho é enviado, e ele toca quando
          alguém clica no seu balão.
        </p>
        <SongPicker editing={editing} />
        <SongFields editing={editing} />
        <Field label="Nota" error={textError} counter={{ used: charCount(text), max: MAX_STATUS_TEXT }}>
          <input
            value={text}
            disabled={step !== null}
            onChange={(e) => setText(sanitizeNoteInput(e.target.value))}
            placeholder="No que você está pensando?"
            className={inputClass}
            aria-label="Nota"
          />
        </Field>
        {error && (
          <p role="alert" className="text-ds-xs text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center justify-end gap-2">
          <p aria-live="polite" className="mr-auto text-ds-xs text-muted">
            {step && STEP_TEXT[step]}
          </p>
          <Button type="button" variant="secondary" disabled={step !== null} onClick={onClose}>
            Cancelar
          </Button>
          <Button type="button" disabled={!editing.canSave} onClick={() => void editing.save()}>
            Salvar
          </Button>
        </div>
      </div>
    </Modal>
  )
}
