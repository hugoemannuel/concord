import { useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { OptionList } from '../../servers/components/editor/OptionList'
import { editTopic, type AutoArchiveMinutes, type EditTopicInput, type Topic } from '../api/topics'
import { ARCHIVE_OPTIONS, topicErrorMessage } from '../lib/topicTexts'
import { useTopicsStore } from '../store/topicsStore'

interface TopicChangeSheetProps {
  title: string
  topic: Topic
  change: EditTopicInput
  /** Falta escolher algo: Salvar fica desligado. */
  disabled?: boolean
  onClose: () => void
  children: ReactNode
}

/** Folha que muda uma coisa do tópico: o campo, Cancelar e Salvar. O erro vira aviso e a folha continua aberta. */
export function TopicChangeSheet({ title, topic, change, disabled = false, onClose, children }: TopicChangeSheetProps) {
  const [saving, setSaving] = useState(false)
  const save = async (): Promise<void> => {
    setSaving(true)
    try {
      useTopicsStore.getState().put(await editTopic(topic.id, change))
      onClose()
    } catch (err) {
      showToast(topicErrorMessage(err, 'Não foi possível salvar.'), 'error')
      setSaving(false)
    }
  }
  return (
    <ModalSheet title={title} onClose={saving ? undefined : onClose}>
      {children}
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" onPress={onClose} disabled={saving} />
        <Button title="Salvar" onPress={() => void save()} loading={saving} disabled={disabled} />
      </View>
    </ModalSheet>
  )
}

/** Depois de quanto tempo parado o tópico sai da lista. */
export function ArchiveTopicSheet({ topic, onClose }: { topic: Topic; onClose: () => void }) {
  const [minutes, setMinutes] = useState<AutoArchiveMinutes>(topic.auto_archive_minutes)
  return (
    <TopicChangeSheet title="Mudar inatividade" topic={topic} change={{ auto_archive_minutes: minutes }} onClose={onClose}>
      <OptionList chips label="Arquivar depois de parado por" options={ARCHIVE_OPTIONS} value={minutes} onChange={setMinutes} hint="Arquivado, ele sai da barra de canais e volta quando alguém escrever." />
    </TopicChangeSheet>
  )
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }
})
