import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { ActivityLine } from '../../activity/components/ActivityLine'
import { Avatar } from '../../../shared/ui/Avatar'
import { StyledName } from '../../profile/components/name/StyledName'
import type { NameStyle } from '../../profile/lib/nameStyle'
import type { PresenceStatus } from '../lib/presenceStatus'
import { PresenceDot } from './PresenceDot'

export interface RowAction {
  /** O leitor de tela diz o rótulo com o nome da pessoa ("Aceitar Caio"). */
  label: string
  onPress: () => void
  /** Botão redondo com o ícone; sem ele, o rótulo escrito. */
  icon?: keyof typeof Ionicons.glyphMap
  tone?: 'accept' | 'danger'
}

const TONE = { default: colors.interactiveNormal, accept: colors.textPositive, danger: colors.textDanger }

function ActionButton({ action, name }: { action: RowAction; name: string }) {
  const { icon, label, tone = 'default', onPress } = action
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${name}`} onPress={onPress} style={({ pressed }) => [styles.action, !icon && styles.textAction, pressed && styles.actionPressed]}>
      {icon ? <Ionicons name={icon} size={20} color={TONE[tone]} /> : <Text style={styles.actionText}>{label}</Text>}
    </Pressable>
  )
}

interface FriendRowProps {
  name: string
  /** De quem é o nome e o estilo dele. */
  userId?: string
  nameStyle?: Partial<NameStyle> | null
  subtitle?: string
  avatarUri?: string | null
  /** Moldura do avatar (#482). */
  decorationUrl?: string | null
  /** O jogo ou a música no lugar do subtítulo (quem chama lê a atividade). */
  activityUserId?: string
  /** Bolinha de presença (só nas listas de amigos). */
  presence?: PresenceStatus
  /** Tocar na pessoa (avatar e nome): abre o perfil. Sem ele, não é um botão. */
  onPress?: () => void
  actions: RowAction[]
}

/** Linha de uma pessoa nas listas de amigos: foto, nome, o que ela está fazendo e os botões à direita. */
export function FriendRow({ name, userId, nameStyle, subtitle, avatarUri, decorationUrl, activityUserId, presence, onPress, actions }: FriendRowProps) {
  const status = subtitle ? (
    <Text style={styles.subtitle} numberOfLines={1}>
      {subtitle}
    </Text>
  ) : null
  const person = (
      <View style={styles.person}>
        <View>
          <Avatar name={name} uri={avatarUri} size={40} decorationUrl={decorationUrl} />
          {presence ? (
            <View style={styles.dot}>
              <PresenceDot status={presence} />
            </View>
          ) : null}
        </View>
        <View style={styles.texts}>
          <StyledName name={name} userId={userId} nameStyle={nameStyle} style={styles.name} />
          {activityUserId ? <ActivityLine userId={activityUserId} fallback={status} /> : status}
        </View>
      </View>
  )
  return (
    <View style={styles.row}>
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={subtitle ? `${name}, ${subtitle}` : name}
          onPress={onPress}
          style={({ pressed }) => [styles.personButton, pressed && styles.pressed]}
        >
          {person}
        </Pressable>
      ) : (
        <View style={styles.personButton}>{person}</View>
      )}
      {actions.map((action) => (
        <ActionButton key={action.label} action={action} name={name} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  personButton: { flex: 1, minWidth: 0, minHeight: MIN_TOUCH, justifyContent: 'center', padding: spacing.xs, borderRadius: radius.md },
  pressed: { backgroundColor: colors.bgAccent },
  dot: { position: 'absolute', right: -4, bottom: -4 },
  texts: { flex: 1, minWidth: 0 },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '600' },
  subtitle: { color: colors.textMuted, fontSize: fontSize.xs },
  action: { width: MIN_TOUCH, height: MIN_TOUCH, borderRadius: MIN_TOUCH / 2, backgroundColor: colors.bgSurface, alignItems: 'center', justifyContent: 'center' },
  textAction: { width: undefined, height: undefined, minHeight: MIN_TOUCH, borderRadius: radius.md, paddingHorizontal: spacing.md },
  actionPressed: { backgroundColor: colors.bgAccent },
  actionText: { color: colors.textNormal, fontSize: fontSize.sm, fontWeight: '600' }
})
