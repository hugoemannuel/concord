import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ChatScreen } from '../../chat/components/ChatScreen'
import type { OpenChannel } from '../../chat/components/ChatTop'
import { PostTagsBar } from '../../forum/components/PostTags'
import { useTopicScreen } from '../hooks/useTopicScreen'
import { TopicDialogs } from './TopicDialogs'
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
  const { topic, gone, serverId, isPost, closed, lockedOut, subtitle, items, run, dialog, closeDialog, confirmDelete } = useTopicScreen(topicId, serverIdHint, onOpenChannel)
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
        banner={topic && isPost ? <PostTagsBar topic={topic} /> : undefined}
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
      {topic ? <TopicDialogs dialog={dialog} topic={topic} isPost={isPost} onDelete={confirmDelete} onOpenProfile={onOpenProfile} onClose={closeDialog} /> : null}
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
