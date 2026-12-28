import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Avatar } from '../../../../shared/ui/Avatar'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import { Card } from '../../../team/components/kit/Blocks'
import { useAvisoForm } from '../../hooks/useAvisoForm'
import { EMPTY_DRAFT, type AvisoDraft } from '../../lib/avisoDraft'
import { AvisoForm } from '../admin/AvisoForm'

export interface NotifyUserTarget {
  userId: string
  name: string
  username?: string
  avatarUrl?: string | null
}

function draftFor({ userId, name, username }: NotifyUserTarget): AvisoDraft {
  return { ...EMPTY_DRAFT, target: { type: 'usuario', id: userId, label: username ? `@${username}` : name } }
}

/** Mandar um aviso do time direto a uma pessoa, pelo perfil dela. Enquanto envia, não fecha. */
export function NotifyUserSheet({ target, onClose }: { target: NotifyUserTarget; onClose: () => void }) {
  const { send, ...form } = useAvisoForm(draftFor(target))
  const submit = async (): Promise<void> => {
    if (await send(`Aviso enviado para ${target.name}.`)) onClose()
  }
  return (
    <ModalSheet title={`Notificar ${target.name}`} onClose={form.sending ? undefined : onClose}>
      <Card>
        <View style={styles.person}>
          <Avatar name={target.name} uri={target.avatarUrl} size={36} />
          <View style={styles.texts}>
            <Text style={styles.name}>{target.name}</Text>
            {target.username ? <Text style={styles.username}>@{target.username}</Text> : null}
          </View>
        </View>
      </Card>
      <AvisoForm {...form} titleLabel="Assunto" textLabel="Corpo" onCancel={onClose} onSubmit={() => void submit()} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '600' },
  username: { color: colors.textMuted, fontSize: fontSize.xs }
})
