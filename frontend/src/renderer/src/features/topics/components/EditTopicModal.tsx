import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import Modal from '../../../shared/ui/Modal'
import type { Topic, TopicChange } from '../api/topics'
import { updateTopic } from '../api/topics'
import { topicErrorText } from '../lib/topicRules'
import { useTopicStore } from '../store/topicStore'
import { TopicArchiveField, TopicNameField } from './TopicNameField'

/** Um formulário pequeno que muda uma coisa só no tópico (nome, inatividade, etiquetas). */
export function TopicChangeModal({
  title,
  topic,
  change,
  disabled = false,
  errorText = topicErrorText,
  onClose,
  children
}: {
  title: string
  topic: Topic
  /** O que vai para o servidor ao salvar. */
  change: TopicChange
  disabled?: boolean
  errorText?: (err: unknown, fallback: string) => string
  onClose: () => void
  children: React.ReactNode
}): React.JSX.Element {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const submit = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      useTopicStore.getState().receive(await updateTopic(topic.id, change))
      onClose()
    } catch (err) {
      setError(errorText(err, 'Não foi possível salvar.'))
      setSaving(false)
    }
  }
  return (
    <Modal open title={title} onClose={onClose}>
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        {children}
        {error && (
          <p role="alert" className="text-ds-sm text-danger">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving} disabled={disabled}>
            Salvar
          </Button>
        </div>
      </form>
    </Modal>
  )
}

export function RenameTopicModal({
  topic,
  noun,
  onClose
}: {
  topic: Topic
  noun: string
  onClose: () => void
}): React.JSX.Element {
  const [name, setName] = useState(topic.name)
  return (
    <TopicChangeModal
      title={`Renomear ${noun}`}
      topic={topic}
      change={{ name: name.trim() }}
      disabled={!name.trim()}
      onClose={onClose}
    >
      <TopicNameField label={noun === 'post' ? 'Título' : 'Nome do tópico'} value={name} onChange={setName} />
    </TopicChangeModal>
  )
}

export function ArchiveTopicModal({
  topic,
  onClose
}: {
  topic: Topic
  onClose: () => void
}): React.JSX.Element {
  const [minutes, setMinutes] = useState(topic.auto_archive_minutes)
  return (
    <TopicChangeModal
      title="Mudar inatividade"
      topic={topic}
      change={{ auto_archive_minutes: minutes }}
      onClose={onClose}
    >
      <TopicArchiveField value={minutes} onChange={setMinutes} />
    </TopicChangeModal>
  )
}
