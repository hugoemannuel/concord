import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'

/** O mesmo limite do campo de mensagem. */
const MAX_TEXT = 2000

/** Corrigir o texto de uma mensagem agendada (o horário continua o mesmo). */
export default function EditScheduledModal({
  content,
  busy,
  onSave,
  onClose
}: {
  content: string
  busy: boolean
  onSave: (content: string) => void
  onClose: () => void
}): React.JSX.Element {
  const [text, setText] = useState(content)
  return (
    <Modal open title="Editar mensagem agendada" onClose={onClose}>
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          onSave(text)
        }}
      >
        <textarea
          autoFocus
          name="scheduled-text"
          aria-label="Texto da mensagem"
          className="glass-input resize-none"
          rows={5}
          maxLength={Math.max(MAX_TEXT, content.length)}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={busy} disabled={!text.trim() || text === content}>
            Salvar
          </Button>
        </div>
      </form>
    </Modal>
  )
}
