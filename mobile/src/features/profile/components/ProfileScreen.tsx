import { useState } from 'react'
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { colors, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { BotCardExtras } from '../../bots/components/card/BotCardExtras'
import { CardProfileNotice } from '../../memberProfiles/components/CardProfileNotice'
import { useServerProfiles } from '../../memberProfiles/hooks/useServerProfiles'
import { overlayProfile } from '../../memberProfiles/lib/memberProfile'
import { PersonalNotes } from '../../personalNotes/components/PersonalNotes'
import { useCardPresence } from '../hooks/useCardPresence'
import { useProfileCard } from '../hooks/useProfileCard'
import { isCommunityBot } from '../lib/profileKind'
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
  const own = useServerProfiles(serverId)[userId]
  const [showGlobal, setShowGlobal] = useState(false)
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
      </View>
      {profile ? (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {own ? <CardProfileNotice showingGlobal={showGlobal} onToggle={() => setShowGlobal((g) => !g)} /> : null}
          <ProfileCard profile={showGlobal ? profile : overlayProfile(profile, own)} status={presence} onOpenLink={onOpenLink} serverId={own && showGlobal ? undefined : serverId} />
          {isCommunityBot(profile) ? <BotCardExtras botId={profile.id} serverId={serverId} /> : null}
          <PersonalNotes profile={profile} />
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
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { paddingHorizontal: spacing.sm },
  scroll: { padding: spacing.lg, gap: spacing.lg },
  center: { flex: 1, justifyContent: 'center', gap: spacing.lg, padding: spacing.xl }
})
