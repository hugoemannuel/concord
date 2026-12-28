import { useState } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import type { OpenConversationArgs } from '../../chat/components/DirectMessages'
import { PersonSheet } from '../../profile/components/PersonSheet'
import { useFriendHandlers } from '../hooks/useFriendHandlers'
import { useFriendsStore } from '../store/friendsStore'
import { AddFriend } from './AddFriend'
import { FriendsList } from './FriendsList'
import { FriendsTabs, type FriendsTab } from './FriendsTabs'

interface FriendsScreenProps {
  onBack: () => void
  onOpenConversation: (args: OpenConversationArgs) => void
  /** Tocar numa pessoa abre o perfil dela. */
  onOpenProfile?: (userId: string) => void
  /** Aba aberta ao entrar (Configurações → Ver bloqueados abre em Bloqueado). */
  initialTab?: FriendsTab
}

/** Tela de Amigos: as abas Online, Todos, Pendente e Bloqueado, com busca, e Adicionar amigo. */
export function FriendsScreen({ onBack, onOpenConversation, onOpenProfile, initialTab = 'online' }: FriendsScreenProps) {
  const { top } = useSafeAreaInsets()
  const [tab, setTab] = useState<FriendsTab>(initialTab)
  const [query, setQuery] = useState('')
  const requests = useFriendsStore((s) => s.pending.filter((p) => p.direction === 'incoming').length)
  const { on, menu, closeMenu } = useFriendHandlers({ onOpenConversation, onOpenProfile })

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={top}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={onBack} />
        <Text accessibilityRole="header" style={styles.title}>
          Amigos
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Adicionar amigo"
          accessibilityState={{ selected: tab === 'add' }}
          onPress={() => setTab('add')}
          style={({ pressed }) => [styles.addButton, (pressed || tab === 'add') && styles.addButtonOn]}
        >
          <Text style={styles.addText}>Adicionar amigo</Text>
        </Pressable>
      </View>
      <FriendsTabs selected={tab} requests={requests} onSelect={setTab} />
      {tab === 'add' ? (
        <ScrollView keyboardShouldPersistTaps="handled">
          <AddFriend />
          <Text style={styles.hint}>Seus amigos vão aparecer aqui quando aceitarem o pedido.</Text>
        </ScrollView>
      ) : (
        <>
          <TextInput
            accessibilityLabel="Buscar"
            placeholder="Buscar"
            placeholderTextColor={colors.textFaint}
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.search}
          />
          <FriendsList tab={tab} query={query} on={on} />
        </>
      )}
      {menu ? <PersonSheet profile={menu} relation="friend" onClose={closeMenu} /> : null}
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  addButton: { minHeight: MIN_TOUCH, paddingHorizontal: spacing.md, marginVertical: spacing.xs, borderRadius: radius.md, backgroundColor: colors.greenStrong, justifyContent: 'center' },
  addButtonOn: { backgroundColor: colors.green },
  addText: { color: colors.white, fontSize: fontSize.sm, fontWeight: '700' },
  search: { minHeight: MIN_TOUCH, marginHorizontal: spacing.sm, borderRadius: radius.md, backgroundColor: colors.bgInput, color: colors.textNormal, fontSize: fontSize.md, paddingHorizontal: spacing.md },
  hint: { color: colors.textMuted, fontSize: fontSize.md, textAlign: 'center', padding: spacing.xl }
})
