import { useState } from 'react'
import { showToast } from '../../../../shared/store/toastStore'
import Button from '../../../../shared/ui/Button'
import type { Plugin } from '../../api/plugins'
import { useAction } from '../../hooks/useAction'
import { reviewActions, type ReviewAction } from '../../lib/reviewActions'
import { usePluginReviewStore } from '../../store/pluginReviewStore'

const VARIANT = { approve: 'success', restore: 'success', reject: 'ghost', remove: 'danger' } as const

/** O motivo, que o autor lê, e a confirmação. */
function NoteForm({
  action,
  busy,
  onSend,
  onCancel
}: {
  action: ReviewAction
  busy: boolean
  onSend: (note: string) => void
  onCancel: () => void
}): React.JSX.Element {
  const [note, setNote] = useState('')
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        onSend(note.trim())
      }}
    >
      <label className="flex flex-col gap-1.5 text-ds-sm font-medium text-secondary">
        Motivo (o autor vai ler)
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={500}
          rows={2}
          className="glass-input resize-y"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="danger" loading={busy} disabled={note.trim() === ''}>
          {action.label}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancelar
        </Button>
      </div>
    </form>
  )
}

/** Aprovar, recusar com motivo, tirar do ar e devolver. */
export default function ReviewActions({ plugin }: { plugin: Plugin }): React.JSX.Element {
  const [asking, setAsking] = useState<ReviewAction | null>(null)
  const { busy, run } = useAction()

  const decide = (action: ReviewAction, note?: string): void =>
    run(async () => {
      await usePluginReviewStore.getState().decide(plugin.id, { ...action.decision, note })
      showToast.success('Decisão salva.')
      setAsking(null)
    })

  if (asking) {
    return <NoteForm action={asking} busy={busy} onSend={(note) => decide(asking, note)} onCancel={() => setAsking(null)} />
  }
  return (
    <div className="flex flex-wrap gap-2">
      {reviewActions(plugin).map((action) => (
        <Button
          key={action.id}
          size="sm"
          variant={VARIANT[action.id]}
          disabled={busy}
          onClick={() => (action.note === 'none' ? decide(action) : setAsking(action))}
        >
          {action.label}
        </Button>
      ))}
    </div>
  )
}
