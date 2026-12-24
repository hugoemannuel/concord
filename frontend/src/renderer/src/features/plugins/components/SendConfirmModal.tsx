import { useState } from 'react'
import { mentionsEveryone } from '../lib/bridge/sendConsent'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'

/** O plugin quer mandar uma mensagem em nome da pessoa: mostra o texto e pergunta. */
export default function SendConfirmModal({
  pluginName,
  channelName,
  text,
  onAnswer
}: {
  pluginName: string
  channelName: string
  text: string
  onAnswer: (send: boolean, always: boolean) => void
}): React.JSX.Element {
  const [always, setAlways] = useState(false)
  const everyone = mentionsEveryone(text)
  return (
    <Modal open title="Mandar esta mensagem?" onClose={() => onAnswer(false, false)}>
      <div className="flex flex-col gap-4">
        <p className="text-ds-sm text-secondary">
          O plugin {pluginName} quer mandar isto em seu nome, em <b className="text-strong">#{channelName}</b>:
        </p>
        <p className="max-h-60 overflow-y-auto whitespace-pre-wrap break-words rounded-lg border border-subtle bg-surface p-3 text-ds-sm text-normal">
          {text}
        </p>
        {everyone ? (
          <p className="text-ds-xs text-warning">Esta mensagem chama todo mundo do canal.</p>
        ) : (
          <label className="flex min-h-10 cursor-pointer items-center gap-3 text-ds-sm text-normal">
            <input
              type="checkbox"
              checked={always}
              onChange={(e) => setAlways(e.target.checked)}
              className="size-4 accent-brand"
            />
            Sempre permitir neste plugin
          </label>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={() => onAnswer(false, false)}>
            Não mandar
          </Button>
          <Button onClick={() => onAnswer(true, always)}>Mandar</Button>
        </div>
      </div>
    </Modal>
  )
}
