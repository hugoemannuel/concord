import { Ionicons } from '@expo/vector-icons'
import { memo, useCallback, useMemo, useState } from 'react'
import { FlatList, Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { mediaSrc } from '../../../../../shared/lib/mediaUrl'
import { colors, fontSize, radius, spacing } from '../../../../../shared/theme/tokens'
import { Avatar } from '../../../../../shared/ui/Avatar'
import { Button } from '../../../../../shared/ui/Button'
import { IconButton } from '../../../../../shared/ui/IconButton'
import { Input } from '../../../../../shared/ui/Input'
import { SelectField } from '../../../../../shared/ui/SelectField'
import { DECORATION_CATEGORIES, DECORATION_NONE_ID, decorationStillUrl, decorationUrl, filterDecorations, surpriseDecoration, type DecorationFilter } from '../../../../profile/lib/decorationCatalog'

const COLUMNS = 3
const FILTERS = [{ value: 'all', label: 'Todas as categorias' }, { value: 'animated', label: 'Animadas' }, ...DECORATION_CATEGORIES.map((c) => ({ value: c.id as string, label: c.label }))]

interface CellProps {
  id: string | null
  label: string
  selected: boolean
  onSelect: (id: string | null) => void
}

/** Uma moldura da grade, parada (dezenas de animações juntas pesariam); a prévia em cima é que se mexe. */
const DecorationCell = memo(function DecorationCell({ id, label, selected, onSelect }: CellProps) {
  const src = mediaSrc(decorationStillUrl(id))
  return (
    <Pressable accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: selected }} onPress={() => onSelect(id)} style={[styles.cell, selected && styles.cellOn]}>
      <View style={styles.art}>
        {src ? (
          <>
            <View style={styles.face} />
            <Image source={{ uri: src }} style={StyleSheet.absoluteFill} resizeMode="contain" />
          </>
        ) : (
          <Ionicons name={id === null ? 'arrow-undo-outline' : 'ban-outline'} size={26} color={colors.interactiveNormal} />
        )}
      </View>
      <Text numberOfLines={2} style={styles.cellText}>
        {label}
      </Text>
    </Pressable>
  )
})

interface DecorationSheetProps {
  name: string
  avatarUrl?: string | null
  /** A moldura de agora: id, DECORATION_NONE_ID (nenhuma) ou null (herda do global; só num servidor). */
  current: string | null
  /** Num servidor: dá para usar a do perfil global, que é esta. */
  inherit?: { globalId: string | null }
  busy: boolean
  /** Devolve o erro (null = salvou e fecha). */
  onApply: (id: string | null) => Promise<string | null>
  onClose: () => void
}

/** O catálogo de molduras em tela cheia: busca, categoria, prévia que se mexe, "Surpreenda-me" e "Aplicar". */
export function DecorationSheet({ name, avatarUrl, current, inherit, busy, onApply, onClose }: DecorationSheetProps) {
  const insets = useSafeAreaInsets()
  const [selected, setSelected] = useState(current)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<DecorationFilter>('all')
  const [error, setError] = useState<string | null>(null)
  const presets = useMemo(() => filterDecorations(query, filter), [query, filter])
  const canInherit = inherit !== undefined
  const cells = useMemo(
    () => [...(canInherit ? [{ id: null, name: 'Usar padrão do perfil' }] : []), { id: DECORATION_NONE_ID, name: 'Nenhum' }, ...presets.map((p) => ({ id: p.id as string | null, name: p.name }))],
    [canInherit, presets]
  )
  const select = useCallback((id: string | null) => setSelected(id), [])
  const shown = selected === null ? (inherit?.globalId ?? null) : selected
  const apply = async (): Promise<void> => {
    const failure = await onApply(selected)
    setError(failure)
    if (!failure) onClose()
  }
  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + spacing.sm }]}>
        <View style={styles.header}>
          <IconButton icon="close" label="Fechar" onPress={onClose} />
          <Text accessibilityRole="header" style={styles.title}>
            Mudar moldura de avatar
          </Text>
        </View>
        <FlatList
          data={cells}
          numColumns={COLUMNS}
          keyExtractor={(item) => item.id ?? 'herdar'}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.list}
          columnWrapperStyle={styles.line}
          initialNumToRender={15}
          ListHeaderComponent={
            <View style={styles.top}>
              <View accessibilityLabel="Prévia" style={styles.preview}>
                <Avatar name={name} uri={avatarUrl} size={96} animated decorationUrl={decorationUrl(shown)} />
              </View>
              <Button title="Surpreenda-me" variant="secondary" onPress={() => setSelected(surpriseDecoration(selected).id)} />
              <Input label="Buscar moldura" value={query} placeholder="Buscar moldura..." onChangeText={setQuery} />
              <SelectField label="Filtrar por categoria" options={FILTERS} value={filter} onChange={(f) => setFilter(f as DecorationFilter)} />
              <Text style={styles.count}>
                {presets.length} {presets.length === 1 ? 'moldura' : 'molduras'}
              </Text>
            </View>
          }
          ListFooterComponent={presets.length === 0 ? <Text style={styles.empty}>Nenhuma moldura encontrada para essa busca.</Text> : undefined}
          renderItem={({ item }) => <DecorationCell id={item.id} label={item.name} selected={selected === item.id} onSelect={select} />}
        />
        <View style={styles.footer}>
          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          ) : null}
          <Button title="Aplicar" variant="contrast" loading={busy} disabled={selected === current} onPress={() => void apply()} />
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  list: { padding: spacing.lg, gap: spacing.sm },
  line: { gap: spacing.sm },
  top: { gap: spacing.md, paddingBottom: spacing.sm },
  preview: { alignItems: 'center', paddingVertical: spacing.lg, borderRadius: radius.lg, backgroundColor: colors.bgSurface },
  count: { color: colors.textMuted, fontSize: fontSize.xs },
  cell: { flex: 1, maxWidth: `${100 / COLUMNS}%`, alignItems: 'center', gap: spacing.xs, padding: spacing.sm, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  cellOn: { borderColor: colors.textStrong, backgroundColor: colors.bgAccent },
  art: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  face: { width: 51, height: 51, borderRadius: 26, backgroundColor: colors.bgAccent, borderWidth: 1, borderColor: colors.borderSubtle },
  cellText: { color: colors.textNormal, fontSize: fontSize.xs, textAlign: 'center' },
  empty: { color: colors.textMuted, fontSize: fontSize.sm, textAlign: 'center', paddingVertical: spacing.xl },
  footer: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  error: { color: colors.textDanger, fontSize: fontSize.sm }
})
