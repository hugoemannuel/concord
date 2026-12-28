import { useCallback, useState } from 'react'
import { Image, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing, veil } from '../../../shared/theme/tokens'
import { LoadFailed } from '../../../shared/ui/LoadFailed'
import { ExpressionBar } from '../../emojis/components/ExpressionBar'
import { ExpressionDetails } from '../../emojis/components/ExpressionDetails'
import { PickerList } from '../../emojis/components/PickerList'
import { columnsFor } from '../../emojis/lib/pickerRows'
import { useRecentExpressions } from '../../emojis/store/recentExpressions'
import { deleteServerSticker, uploadServerSticker } from '../../expressions/api/expressions'
import { useExpressionRights } from '../../expressions/hooks/useExpressionRights'
import { MAX_STICKERS_PER_SERVER } from '../../expressions/lib/expressionRules'
import { EXPRESSION_TEXTS } from '../../expressions/lib/expressionTexts'
import type { ServerSticker } from '../api/stickers'
import { useStickerPicker } from '../hooks/useStickerPicker'
import { useStickerSrc } from '../hooks/useStickerSrc'
import { APP_ORIGIN } from '../lib/stickerPacks'
import { useStickersStore } from '../store/stickersStore'

interface StickersTabProps {
  serverId?: string | null
  search: string
  /** Figurinhas de outros servidores liberadas aqui. */
  allowExternal?: boolean
  onSelect: (sticker: ServerSticker) => void
}

const CELL_WIDTH = 116
const MIN_COLUMNS = 3
const keyOf = (sticker: ServerSticker): string => sticker.id

function StickerImage({ id }: { id: string }) {
  const { src } = useStickerSrc(id)
  return src ? <Image source={{ uri: src }} style={styles.image} resizeMode="contain" /> : <View style={styles.loading} />
}

async function removeSticker(sticker: ServerSticker): Promise<void> {
  try {
    await deleteServerSticker(sticker.server_id, sticker.id)
    useStickersStore.getState().remove(sticker.id)
  } catch {
    showToast('Não foi possível excluir a figurinha.', 'error')
  }
}

/** De onde vem a figurinha segurada, com o excluir para quem pode (as do app não se apagam). */
function StickerDetails({ sticker, canDelete, onClose }: { sticker: ServerSticker; canDelete: boolean; onClose: () => void }) {
  const server = useStickersStore((s) => s.groups.find((g) => g.server.id === sticker.server_id)?.server.name)
  const fromServer = server ? `de ${server}` : 'de outro servidor'
  return (
    <ExpressionDetails
      image={<StickerImage id={sticker.id} />}
      title={sticker.name}
      origin={sticker.server_id ? fromServer : APP_ORIGIN}
      remove={
        canDelete && sticker.server_id
          ? { label: 'Excluir figurinha', question: EXPRESSION_TEXTS.sticker.deleteBody(sticker.name), run: () => removeSticker(sticker) }
          : undefined
      }
      onClose={onClose}
    />
  )
}

/** Sem nada para mostrar: carregando, sem rede, a busca que não achou ou nenhuma figurinha. */
function Nothing({ status, searching, onRetry }: { status: string; searching: boolean; onRetry: () => void }) {
  if (status === 'failed') return <LoadFailed text={EXPRESSION_TEXTS.sticker.loadError} onRetry={onRetry} />
  if (status !== 'ready') return <Text style={styles.text}>Carregando figurinhas…</Text>
  return <Text style={styles.text}>{searching ? 'Nenhuma figurinha encontrada.' : 'Nenhuma figurinha nos seus servidores ainda.'}</Text>
}

/** Aba "Figurinhas" do seletor: os pacotes do app, as usadas com frequência e as de todos os meus servidores. */
export function StickersTab({ serverId, search, allowExternal = true, onSelect }: StickersTabProps) {
  const { width } = useWindowDimensions()
  const { sections, rail, status, retry, notice, count } = useStickerPicker({ search, serverId, allowExternal })
  const rights = useExpressionRights('sticker', serverId)
  const [details, setDetails] = useState<ServerSticker | null>(null)
  const room = width - spacing.md * 2
  const columns = columnsFor(room, CELL_WIDTH, MIN_COLUMNS)
  const side = room / columns

  const renderItem = useCallback(
    (sticker: ServerSticker) => (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={sticker.name}
        accessibilityHint="Segure para ver de onde vem"
        onPress={() => {
          useRecentExpressions.getState().record('sticker', sticker.id)
          onSelect(sticker)
        }}
        onLongPress={() => setDetails(sticker)}
        style={[styles.cell, { height: side - spacing.sm }]}
      >
        <StickerImage id={sticker.id} />
      </Pressable>
    ),
    [onSelect, side]
  )
  const upload = async (name: string, file: Parameters<typeof uploadServerSticker>[2]): Promise<void> => {
    if (serverId) useStickersStore.getState().add(await uploadServerSticker(serverId, name, file))
  }

  return (
    <View style={styles.tab}>
      {serverId && !search ? (
        <ExpressionBar kind="sticker" count={`${count} / ${MAX_STICKERS_PER_SERVER} figurinhas`} canAdd={rights.canAdd && count < MAX_STICKERS_PER_SERVER} upload={upload} />
      ) : null}
      {notice ? <Text style={styles.text}>{notice}</Text> : null}
      {sections.length === 0 || (status !== 'ready' && sections.every((s) => s.items.length === 0)) ? (
        <Nothing status={status} searching={search.trim() !== ''} onRetry={retry} />
      ) : (
        <PickerList key={search ? 'busca' : 'tudo'} sections={sections} rail={rail} columns={columns} itemHeight={side} keyOf={keyOf} renderItem={renderItem} />
      )}
      {details ? <StickerDetails sticker={details} canDelete={rights.canDelete(details)} onClose={() => setDetails(null)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  tab: { flex: 1, gap: spacing.xs },
  text: { color: colors.textMuted, fontSize: fontSize.sm },
  cell: { marginRight: spacing.sm, alignItems: 'center', justifyContent: 'center', borderRadius: radius.lg, backgroundColor: veil(0.05), padding: 4 },
  image: { width: '100%', height: '100%' },
  loading: { width: 40, height: 40, borderRadius: radius.sm, backgroundColor: veil(0.1) }
})
