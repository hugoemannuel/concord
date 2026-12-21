import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ConfirmSheet } from '../../../shared/ui/ConfirmSheet'
import { ChatScreen } from '../../chat/components/ChatScreen'
import type { OpenChannel } from '../../chat/components/ChatTop'
import { useTopicScreen } from '../hooks/useTopicScreen'
import { RenameTopicSheet } from './TopicFormSheet'
import { TopicNotice } from './TopicNotice'
import { TopicOptions } from './TopicOptions'

interface TopicScreenProps {
  topicId: string
  /** O que já se sabe de quem abriu (o resto vem do servidor). */
  name?: string
  serverId?: string
  onOpenProfile?: (userId: string) => void
  onOpenChannel?: OpenChannel
  onBack: () => void
}

/** Um tópico (ou post de fórum) em tela cheia: o chat do canal com o id dele, mais seguir, renomear, fechar e apagar. */
export function TopicScreen({ topicId, name = '', serverId: serverIdHint, onOpenProfile, onOpenChannel, onBack }: TopicScreenProps) {
  const { topic, gone, serverId, isPost, closed, lockedOut, subtitle, items, run, dialog, closeDialog, confirmDelete } = useTopicScreen(topicId, serverIdHint)
  if (gone) return <Gone onBack={onBack} />
  return (
    <>
      <ChatScreen
        variant="topic"
        id={topicId}
        serverId={serverId}
        title={topic?.name ?? name}
        onOpenProfile={onOpenProfile}
        onOpenChannel={onOpenChannel}
        onBack={onBack}
        topic={{
          subtitle,
          readOnly: lockedOut,
          notice: closed || lockedOut ? <TopicNotice lockedOut={lockedOut} isPost={isPost} /> : null,
          options: (close) => (
            <TopicOptions
              items={items}
              onAction={(action) => {
                close()
                run(action)
              }}
            />
          )
        }}
      />
      {dialog === 'rename' && topic ? <RenameTopicSheet topic={topic} isPost={isPost} onClose={closeDialog} /> : null}
      {dialog === 'delete' ? (
        <ConfirmSheet title={isPost ? 'Apagar post' : 'Apagar tópico'} confirmLabel="Apagar" onConfirm={confirmDelete} onClose={closeDialog}>
          {topic?.name ?? name} e todas as mensagens dele serão apagados. Esta ação não pode ser desfeita.
        </ConfirmSheet>
      ) : null}
    </>
  )
}

function Gone({ onBack }: { onBack: () => void }) {
  return (
    <View style={styles.gone}>
      <Text accessibilityRole="header" style={styles.title}>
        Este tópico não existe mais
      </Text>
      <Text style={styles.text}>Ele foi apagado ou você não tem mais acesso ao canal.</Text>
      <Button title="Voltar" onPress={onBack} />
    </View>
  )
}

const styles = StyleSheet.create({
  gone: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md, padding: spacing.xl, backgroundColor: colors.bgPrimary },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700', textAlign: 'center' },
  text: { color: colors.textMuted, fontSize: fontSize.md, textAlign: 'center' }
})
