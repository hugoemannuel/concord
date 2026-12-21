import { useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { ApiError } from '../../../shared/api/client'
import { showToast } from '../../../shared/store/toastStore'
import { spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import type { Message } from '../../chat/api/messages'
import { OptionList } from '../../servers/components/editor/OptionList'
import { createTopic, editTopic, type AutoArchiveMinutes, type Topic } from '../api/topics'
import { useOpenRoom } from '../hooks/useOpenRoom'
import { ARCHIVE_OPTIONS, MAX_TOPIC_NAME, suggestedTopicName, topicErrorMessage } from '../lib/topicTexts'
import { useTopicsStore } from '../store/topicsStore'

interface NameFormProps {
  title: string
  /** Nome do campo: no post é o título. */
  label?: string
  submitLabel: string
  initialName: string
  onSubmit: (name: string) => Promise<void>
  onClose: () => void
  children?: ReactNode
}

/** Folha com o nome do tópico: criar e renomear. O erro do envio vira aviso e a folha continua aberta. */
function TopicNameSheet({ title, label = 'Nome do tópico', submitLabel, initialName, onSubmit, onClose, children }: NameFormProps) {
  const [name, setName] = useState(initialName)
  const [saving, setSaving] = useState(false)
  const submit = async (): Promise<void> => {
    setSaving(true)
    try {
      await onSubmit(name.trim())
    } catch (err) {
      showToast(topicErrorMessage(err, 'Não foi possível salvar. Tente de novo.'), 'error')
      setSaving(false)
    }
  }
  return (
    <ModalSheet title={title} onClose={saving ? undefined : onClose}>
      <Input label={label} value={name} onChangeText={setName} maxLength={MAX_TOPIC_NAME} autoFocus />
      {children}
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" onPress={onClose} disabled={saving} />
        <Button title={submitLabel} onPress={() => void submit()} loading={saving} disabled={!name.trim()} />
      </View>
    </ModalSheet>
  )
}

/** A mensagem já tinha um tópico (outra pessoa criou antes): o servidor manda qual. */
const existingTopic = (err: unknown): Topic | null => (err instanceof ApiError && err.code === 'topic_exists' ? (err.body.topic as Topic) : null)

/** Criar um tópico no canal, do zero ou a partir de uma mensagem; ao criar, abre. */
export function CreateTopicSheet({ channelId, source, onClose }: { channelId: string; source?: Message | null; onClose: () => void }) {
  const { openTopic } = useOpenRoom()
  const [archive, setArchive] = useState<AutoArchiveMinutes>(1440)
  const create = async (name: string): Promise<void> => {
    const input = { name, auto_archive_minutes: archive, ...(source ? { source_message_id: source.id } : {}) }
    const topic = await createTopic(channelId, input).catch((err: unknown) => {
      const existing = existingTopic(err)
      if (!existing) throw err
      return existing
    })
    useTopicsStore.getState().put(topic)
    onClose()
    openTopic(topic)
  }
  return (
    <TopicNameSheet title="Criar tópico" submitLabel="Criar tópico" initialName={suggestedTopicName(source)} onSubmit={create} onClose={onClose}>
      <OptionList chips label="Arquivar depois de" options={ARCHIVE_OPTIONS} value={archive} onChange={setArchive} hint="Sem mensagens novas nesse prazo, o tópico sai da lista. Uma mensagem nova o traz de volta." />
    </TopicNameSheet>
  )
}

export function RenameTopicSheet({ topic, isPost = false, onClose }: { topic: Topic; isPost?: boolean; onClose: () => void }) {
  const rename = async (name: string): Promise<void> => {
    useTopicsStore.getState().put(await editTopic(topic.id, { name }))
    onClose()
  }
  return <TopicNameSheet title={isPost ? 'Renomear post' : 'Renomear tópico'} label={isPost ? 'Título' : undefined} submitLabel="Salvar" initialName={topic.name} onSubmit={rename} onClose={onClose} />
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }
})
