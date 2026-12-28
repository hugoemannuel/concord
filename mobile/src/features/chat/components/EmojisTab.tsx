import { useCallback, useState } from 'react'
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { CustomEmojiCell, CustomEmojiImage } from '../../emojis/components/CustomEmojiCell'
import { ExpressionBar } from '../../emojis/components/ExpressionBar'
import { ExpressionDetails } from '../../emojis/components/ExpressionDetails'
import { PickerList } from '../../emojis/components/PickerList'
import { useEmojiPicker, type EmojiChoice } from '../../emojis/hooks/useEmojiPicker'
import type { PickerEmoji } from '../../emojis/lib/customEmoji'
import { columnsFor } from '../../emojis/lib/pickerRows'
import { useCustomEmojisStore } from '../../emojis/store/customEmojisStore'
import { useRecentExpressions } from '../../emojis/store/recentExpressions'
import { deleteServerEmoji, uploadServerEmoji } from '../../expressions/api/expressions'
import { useExpressionRights } from '../../expressions/hooks/useExpressionRights'
import { EXPRESSION_TEXTS } from '../../expressions/lib/expressionTexts'
import { MAX_EMOJIS_PER_SERVER } from '../../expressions/lib/expressionUpload'

interface EmojisTabProps {
  search: string
  onSelect: (emoji: string) => void
  /** Emoji personalizado dos meus servidores; sem ele, só os emojis comuns. */
  onSelectCustom?: (emoji: PickerEmoji) => void
  /** Servidor atual: os emojis dele vêm primeiro. */
  serverId?: string | null
  /** Emojis de outros servidores liberados aqui (USE_EXTERNAL_EMOJIS). */
  allowExternal?: boolean
  /** Com o contador e o "Novo emoji" do servidor (no campo de mensagem). */
  creates?: boolean
}

const CELL_WIDTH = 52
const MIN_COLUMNS = 6
const keyOf = (choice: EmojiChoice): string => choice.key

async function removeEmoji(emoji: PickerEmoji): Promise<void> {
  try {
    await deleteServerEmoji(emoji.server_id, emoji.id)
    useCustomEmojisStore.getState().remove(emoji.id)
  } catch {
    showToast('Não foi possível excluir o emoji.', 'error')
  }
}

/** De onde vem o emoji segurado, com o excluir para quem pode. */
function EmojiDetails({ emoji, canDelete, onClose }: { emoji: PickerEmoji; canDelete: boolean; onClose: () => void }) {
  const server = useCustomEmojisStore((s) => s.groups.find((g) => g.server.id === emoji.server_id)?.server.name)
  const title = `:${emoji.name}:`
  return (
    <ExpressionDetails
      image={<CustomEmojiImage id={emoji.id} />}
      title={title}
      origin={server ? `de ${server}` : 'de outro servidor'}
      remove={canDelete ? { label: 'Excluir emoji', question: EXPRESSION_TEXTS.emoji.deleteBody(title), run: () => removeEmoji(emoji) } : undefined}
      onClose={onClose}
    />
  )
}

/** Aba "Emojis" do seletor: os usados com frequência, os dos meus servidores e os comuns. */
export function EmojisTab({ search, onSelect, onSelectCustom, serverId, allowExternal, creates = false }: EmojisTabProps) {
  const { width } = useWindowDimensions()
  const { sections, rail, notice, count } = useEmojiPicker({ search, serverId, allowExternal, customs: Boolean(onSelectCustom) })
  const rights = useExpressionRights('emoji', creates ? serverId : null)
  const [details, setDetails] = useState<PickerEmoji | null>(null)

  const renderItem = useCallback(
    (choice: EmojiChoice) => {
      const used = (): void => useRecentExpressions.getState().record('emoji', choice.key)
      if ('custom' in choice) {
        const pick = (emoji: PickerEmoji): void => {
          used()
          onSelectCustom?.(emoji)
        }
        return <CustomEmojiCell emoji={choice.custom} onSelect={pick} onDetails={setDetails} />
      }
      const { emoji, label } = choice.unicode
      const pick = (): void => {
        used()
        onSelect(emoji)
      }
      return (
        <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={pick} style={styles.cell}>
          <Text allowFontScaling={false} style={styles.emoji}>
            {emoji}
          </Text>
        </Pressable>
      )
    },
    [onSelect, onSelectCustom]
  )

  const upload = async (name: string, file: Parameters<typeof uploadServerEmoji>[2]): Promise<void> => {
    if (serverId) useCustomEmojisStore.getState().add(await uploadServerEmoji(serverId, name, file))
  }

  return (
    <View style={styles.tab}>
      {creates && serverId && !search ? (
        <ExpressionBar kind="emoji" count={`${count} / ${MAX_EMOJIS_PER_SERVER} emojis`} canAdd={rights.canAdd && count < MAX_EMOJIS_PER_SERVER} upload={upload} />
      ) : null}
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      {sections.length === 0 ? (
        <Text style={styles.notice}>Nenhum emote encontrado</Text>
      ) : (
        <PickerList key={search ? 'busca' : 'tudo'} sections={sections} rail={rail} columns={columnsFor(width - spacing.md * 2, CELL_WIDTH, MIN_COLUMNS)} itemHeight={MIN_TOUCH} keyOf={keyOf} renderItem={renderItem} />
      )}
      {details ? <EmojiDetails emoji={details} canDelete={creates && rights.canDelete(details)} onClose={() => setDetails(null)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  tab: { flex: 1, gap: spacing.xs },
  notice: { color: colors.textMuted, fontSize: fontSize.xs },
  cell: { height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md },
  emoji: { color: colors.textNormal, fontSize: 26 }
})
