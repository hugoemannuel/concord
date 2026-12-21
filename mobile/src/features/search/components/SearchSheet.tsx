import { useMemo, useRef } from 'react'
import { Modal, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { IconButton } from '../../../shared/ui/IconButton'
import type { SearchResult, SearchScope } from '../api/search'
import { useSearchBar } from '../hooks/useSearchBar'
import { useSearchOptions } from '../hooks/useSearchOptions'
import { resultRoom } from '../lib/searchResults'
import { useSearchStore } from '../store/searchStore'
import { SearchResults } from './SearchResults'
import { SearchSuggestionList } from './SearchSuggestionList'

interface SearchSheetProps {
  scope: SearchScope
  /** Nome da DM, do grupo ou do servidor ("Buscar em …"). */
  name: string
  /** Sala aberta agora: resultado dela só rola até a mensagem. */
  room: string
  onClose: () => void
  /** Resultado de outro canal (ou tópico) do servidor: abre (e lá pula até a mensagem). */
  onOpenChannel: (channelId: string, channelName: string, topicParentId?: string | null) => void
}

/** Busca de mensagens em tela cheia (DM, grupo ou servidor): filtros sugeridos como no desktop e os resultados embaixo. */
export function SearchSheet({ scope, name, room, onClose, onOpenChannel }: SearchSheetProps) {
  const insets = useSafeAreaInsets()
  const options = useSearchOptions(scope)
  const bar = useSearchBar(scope, options)
  const input = useRef<TextInputInstance>(null)
  const hasSearch = useSearchStore((s) => s.scope !== null)
  const nicknames = useMemo(() => new Map(options.users.map((u) => [u.id, u.nickname])), [options.users])
  const placeholder = `Buscar em ${name}`

  const open = (result: SearchResult): void => {
    const target = resultRoom(result)
    if (!target) return
    useSearchStore.getState().requestJump(target, result.id)
    onClose()
    if (target !== room && result.channel_id) onOpenChannel(result.channel_id, result.channel_name ?? '', result.topic_parent_id)
  }

  const showMenu = bar.menuOpen && bar.items.length > 0
  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={styles.bar}>
          <IconButton icon="arrow-back" label="Fechar busca" onPress={onClose} />
          <TextInput
            ref={input}
            autoFocus
            accessibilityLabel={placeholder}
            placeholder={placeholder}
            placeholderTextColor={colors.textFaint}
            value={bar.text}
            onChangeText={bar.change}
            onFocus={bar.openMenu}
            onSelectionChange={(e) => bar.select(e.nativeEvent.selection.end)}
            onSubmitEditing={bar.submit}
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          {bar.text ? <IconButton icon="close-circle" label="Limpar busca" onPress={bar.clear} /> : null}
        </View>
        {showMenu || !hasSearch ? (
          <SearchSuggestionList
            items={bar.items}
            onChoose={(item) => {
              const caret = bar.choose(item)
              if (caret !== null) requestAnimationFrame(() => input.current?.setSelection?.(caret, caret))
            }}
          />
        ) : (
          <SearchResults nicknameOf={(id) => nicknames.get(id)} onOpen={open} />
        )}
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.borderSubtle },
  input: { flex: 1, minHeight: MIN_TOUCH - 4, paddingHorizontal: spacing.md, borderRadius: radius.md, backgroundColor: colors.bgInput, color: colors.textStrong, fontSize: fontSize.md }
})
