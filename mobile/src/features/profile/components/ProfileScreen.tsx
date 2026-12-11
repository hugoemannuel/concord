import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native'
import { colors, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { useCardPresence } from '../hooks/useCardPresence'
import { useProfileCard } from '../hooks/useProfileCard'
import { ProfileCard } from './card/ProfileCard'
import { ProfileActions, type ProfileNavigation } from './ProfileActions'

interface ProfileScreenProps extends ProfileNavigation {
  userId: string
  onBack: () => void
  onOpenLink?: (url: string) => void
  /** Aberto de um servidor: o cartão mostra apelido, cargos e "neste servidor". */
  serverId?: string
}

/** Cartão de uma pessoa em tela cheia: carregando, erro (com tentar de novo) ou o cartão. */
export function ProfileScreen({ userId, onBack, onOpenLink, serverId, onOpenConversation, onCalling }: ProfileScreenProps) {
  const { profile, status, reload } = useProfileCard(userId)
  const presence = useCardPresence(userId)
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
      </View>
      {profile ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <ProfileCard profile={profile} status={presence} onOpenLink={onOpenLink} serverId={serverId} />
          <ProfileActions profile={profile} serverId={serverId} onOpenConversation={onOpenConversation} onCalling={onCalling} />
        </ScrollView>
      ) : status === 'error' ? (
        <View style={styles.center}>
          <Banner message="Não foi possível abrir esse perfil." />
          <Button title="Tentar de novo" variant="secondary" onPress={reload} />
        </View>
      ) : (
        <View style={styles.center}>
          <ActivityIndicator testID="profile-loading" color={colors.brand} />
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { paddingHorizontal: spacing.sm },
  scroll: { padding: spacing.lg, gap: spacing.lg },
  center: { flex: 1, justifyContent: 'center', gap: spacing.lg, padding: spacing.xl }
})
