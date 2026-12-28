import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import Input from '../../../../shared/ui/Input'
import Modal from '../../../../shared/ui/Modal'
import { MAX_MODERATION_REASON, validateModerationReason } from '../../lib/adminSalinhas'

export type MatchModerationMode = 'cancelar' | 'apagar'

export function AdminMatchModerationModal({
  mode,
  game,
  postCount,
  pending,
  onCancelMatch,
  onDeleteMatch,
  onClose
}: {
  mode: MatchModerationMode | null
  game: string
  postCount: number
  pending: boolean
  onCancelMatch: (motivo: string, apagarPosts: boolean) => Promise<boolean>
  onDeleteMatch: (motivo: string) => Promise<boolean>
  onClose: () => void
}): React.JSX.Element {
  const isDelete = mode === 'apagar'
  const title = isDelete ? 'Apagar partida e avisos?' : 'Cancelar partida?'
  return (
    <Modal open={mode !== null} title={mode ? title : undefined} onClose={pending ? undefined : onClose}>
      {mode && (
        <ModerationForm
          key={mode}
          isDelete={isDelete}
          game={game}
          postCount={postCount}
          pending={pending}
          onSubmit={async (motivo, apagarPosts) => {
            const ok = isDelete
              ? await onDeleteMatch(motivo)
              : await onCancelMatch(motivo, apagarPosts)
            if (ok) onClose()
          }}
          onClose={onClose}
        />
      )}
    </Modal>
  )
}

function ModerationForm({
  isDelete,
  game,
  postCount,
  pending,
  onSubmit,
  onClose
}: {
  isDelete: boolean
  game: string
  postCount: number
  pending: boolean
  onSubmit: (motivo: string, apagarPosts: boolean) => Promise<void>
  onClose: () => void
}): React.JSX.Element {
  const [motivo, setMotivo] = useState('')
  const [apagarPosts, setApagarPosts] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (e: React.FormEvent): void => {
    e.preventDefault()
    const err = validateModerationReason(motivo)
    if (err) {
      setError(err)
      return
    }
    void onSubmit(motivo.trim(), apagarPosts)
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
      <p className="text-ds-sm text-normal">
        {isDelete
          ? `A partida "${game}" será apagada, os acessos de visitante encerrados e os avisos do Salinha Bot (${postCount}) removidos de todos os servidores.`
          : `A partida "${game}" será cancelada, os acessos de visitante encerrados e quem estava inscrito recebe aviso por DM.`}
      </p>
      <Input
        label="Motivo da moderação (registrado na auditoria)"
        value={motivo}
        maxLength={MAX_MODERATION_REASON}
        disabled={pending}
        onChange={(e) => {
          setMotivo(e.target.value)
          setError(null)
        }}
      />
      {!isDelete && (
        <label className="flex cursor-pointer items-center gap-2 text-ds-sm text-normal">
          <input
            type="checkbox"
            checked={apagarPosts}
            disabled={pending}
            onChange={(e) => setApagarPosts(e.target.checked)}
            className="focus-ring h-4 w-4 rounded border-default"
          />
          <span>Apagar também os avisos do Salinha Bot nos canais ({postCount})</span>
        </label>
      )}
      {error && (
        <p role="alert" className="break-words text-ds-sm text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="ghost" onClick={onClose} disabled={pending}>
          Voltar
        </Button>
        <Button type="submit" variant="danger" loading={pending}>
          {isDelete ? 'Apagar partida e avisos' : 'Cancelar partida'}
        </Button>
      </div>
    </form>
  )
}
