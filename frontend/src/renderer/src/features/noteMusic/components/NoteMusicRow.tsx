import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import Button from '../../../shared/ui/Button'
import IconButton from '../../../shared/ui/IconButton'
import { MusicNoteIcon, TrashIcon } from '../../../shared/ui/icons'
import { noteMusicSaveError, type NoteMusic } from '../lib/noteMusic'
import NoteMusicPlayer from './NoteMusicPlayer'

/** A música dentro do editor da nota: adicionar, ouvir, trocar ou tirar. */
export default function NoteMusicRow({
  music,
  disabled = false,
  onPick,
  onRemove
}: {
  music?: NoteMusic | null
  disabled?: boolean
  onPick: () => void
  onRemove: () => Promise<void>
}): React.JSX.Element {
  const [removing, setRemoving] = useState(false)
  const busy = disabled || removing

  const remove = async (): Promise<void> => {
    setRemoving(true)
    try {
      await onRemove()
    } catch (err) {
      showToast.error(noteMusicSaveError(err))
    } finally {
      setRemoving(false)
    }
  }

  if (!music) {
    return (
      <Button type="button" size="sm" variant="ghost" icon={MusicNoteIcon} disabled={busy} onClick={onPick}>
        Adicionar música
      </Button>
    )
  }
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <NoteMusicPlayer music={music} />
      <div className="flex items-center gap-1.5">
        <Button type="button" size="sm" variant="ghost" icon={MusicNoteIcon} disabled={busy} onClick={onPick}>
          Trocar música
        </Button>
        <IconButton
          icon={TrashIcon}
          label="Tirar a música"
          size="sm"
          variant="danger"
          disabled={busy}
          onClick={() => void remove()}
        />
      </div>
    </div>
  )
}
