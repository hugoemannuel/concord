import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import type { Message } from '../../chat/api/messages'
import PreviewText from '../../chat/components/PreviewText'
import { messagePreviewParts } from '../../chat/lib/polls'
import type { ArchiveMinutes } from '../api/topics'
import { useTopicFlows } from '../hooks/useTopicFlows'
import { openOrCreateTopic } from '../lib/topicFlows'
import { DEFAULT_ARCHIVE, topicErrorText } from '../lib/topicRules'
import { suggestedName } from '../lib/topicName'
import { TopicArchiveField, TopicNameField } from './TopicNameField'

/** Criar tópico, do zero ou a partir de uma mensagem do canal. */
function CreateTopicModal({
  channelId,
  source,
  onClose
}: {
  channelId: string
  source?: Message
  onClose: () => void
}): React.JSX.Element {
  const flows = useTopicFlows()
  const [name, setName] = useState(() => suggestedName(source?.content))
  const [archive, setArchive] = useState<ArchiveMinutes>(DEFAULT_ARCHIVE)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (saving || !name.trim()) return
    setSaving(true)
    setError(null)
    try {
      const topic = await openOrCreateTopic(
        channelId,
        { name: name.trim(), auto_archive_minutes: archive, source_message_id: source?.id },
        flows
      )
      onClose()
      flows.openTopic(topic)
    } catch (err) {
      setError(topicErrorText(err, 'Não foi possível criar o tópico.'))
      setSaving(false)
    }
  }

  return (
    <Modal open title="Criar tópico" onClose={onClose}>
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {source && (
          <div className="min-w-0 rounded-lg border-l-2 border-normal bg-fg/5 px-3 py-2 text-ds-sm text-secondary">
            <p className="text-ds-xs text-muted">
              A partir da mensagem de {source.author?.display_name ?? 'alguém'}
            </p>
            <PreviewText preview={messagePreviewParts(source)} className="line-clamp-2" />
          </div>
        )}
        <TopicNameField
          label="Nome do tópico"
          placeholder="ex.: Churrasco de sábado"
          value={name}
          onChange={setName}
        />
        <TopicArchiveField value={archive} onChange={setArchive} />
        {error && (
          <p role="alert" className="text-ds-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving} disabled={!name.trim()}>
            Criar tópico
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export default CreateTopicModal
