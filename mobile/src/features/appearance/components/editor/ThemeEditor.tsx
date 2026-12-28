import { useDeferredValue, useMemo, useState } from 'react'
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fontSize, MAX_CONTENT_WIDTH, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import { IconButton } from '../../../../shared/ui/IconButton'
import { cleanName, type CustomTheme } from '../../lib/customThemes'
import { adjustmentNotice } from '../../lib/editorText'
import { buildPalette, type Palette } from '../../lib/palette'
import { paletteTheme } from '../../lib/themeColors'
import { useCustomThemesStore } from '../../store/customThemesStore'
import { useThemeEditorStore, type Draft } from '../../store/themeEditorStore'
import { ThemeDemo } from '../ThemePreview'
import { ColorsGroup } from './ColorsGroup'
import { BackdropGroup, EffectsGroup } from './EffectsGroup'
import { ImageGroup } from './ImageGroup'
import { ShapeGroup } from './ShapeGroup'
import { StartGroup } from './StartGroup'

const DEMO_MAX = 200

export interface ThemeEditorProps {
  /** Em chamada não dá para trocar o tema: o editor só salva. */
  inCall: boolean
  /** O tema já está na conta: usar. */
  onSaved: (theme: CustomTheme) => void
}

/** Título, desfazer, refazer e fechar. */
function Header({ draft, onClose }: { draft: Draft; onClose: () => void }) {
  const canUndo = useThemeEditorStore((s) => (s.history?.past.length ?? 0) > 0)
  const canRedo = useThemeEditorStore((s) => (s.history?.future.length ?? 0) > 0)
  const { undo, redo } = useThemeEditorStore.getState()
  return (
    <View style={styles.header}>
      <Text accessibilityRole="header" numberOfLines={1} style={styles.title}>
        {draft.isNew ? 'Novo tema' : 'Editar tema'}
        <Text style={styles.name}> · {draft.name}</Text>
      </Text>
      <IconButton icon="arrow-undo" label="Desfazer" disabled={!canUndo} onPress={undo} />
      <IconButton icon="arrow-redo" label="Refazer" disabled={!canRedo} onPress={redo} />
      <IconButton icon="close" label="Cancelar" onPress={onClose} />
    </View>
  )
}

/** Aviso do que foi ajustado, erro da conta e as ações. */
function Footer({ draft, palette, inCall, onSaved, onRemove }: ThemeEditorProps & { draft: Draft; palette: Palette; onRemove: () => void }) {
  const saving = useCustomThemesStore((s) => s.saving)
  const error = useCustomThemesStore((s) => s.error)
  const notice = adjustmentNotice(palette.adjusted)
  const save = async (): Promise<void> => {
    const { isNew: _isNew, ...theme } = draft
    const next = { ...theme, name: cleanName(theme.name) }
    if (await useCustomThemesStore.getState().save(next)) onSaved(next)
  }
  return (
    <View style={styles.footer}>
      {notice ? <Text style={styles.hint}>{notice}</Text> : null}
      <Text style={styles.hint}>{inCall ? 'Saia da chamada para trocar o tema: o app precisa reiniciar.' : 'O app reinicia para trocar o tema.'}</Text>
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
      <View style={styles.actions}>
        <Button title={inCall ? 'Salvar tema' : 'Salvar e usar'} variant="contrast" loading={saving} onPress={() => void save()} />
        {draft.isNew ? null : <Button title="Apagar" variant="danger" disabled={saving} onPress={onRemove} />}
      </View>
    </View>
  )
}

function Editor({ draft, onClose, onRemove, ...rest }: ThemeEditorProps & { draft: Draft; onClose: () => void; onRemove: () => void }) {
  const { top, bottom } = useSafeAreaInsets()
  const { height } = useWindowDimensions()
  const update = useThemeEditorStore((s) => s.update)
  // Arrastar uma cor muda o rascunho muitas vezes por segundo: a prévia acompanha quando der, sem travar o dedo.
  const shown = useDeferredValue(draft)
  const palette = useMemo(() => buildPalette(shown), [shown])
  const theme = useMemo(() => paletteTheme(shown, palette), [shown, palette])
  const group = { draft, update }
  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={[styles.screen, { paddingTop: top }]}>
        <View style={styles.content}>
          <Header draft={draft} onClose={onClose} />
          <View style={styles.demo}>
            <ThemeDemo theme={theme} height={Math.min(DEMO_MAX, height * 0.24)} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.groups}>
            <StartGroup {...group} />
            <ColorsGroup {...group} palette={palette} />
            <EffectsGroup {...group} scheme={palette.scheme} />
            <BackdropGroup {...group} />
            <ImageGroup {...group} scheme={palette.scheme} />
            <ShapeGroup {...group} />
          </ScrollView>
          <View style={{ paddingBottom: bottom }}>
            <Footer draft={draft} palette={palette} onRemove={onRemove} {...rest} />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

/** Criar ou editar um tema próprio, com a prévia sempre à vista. Montado uma vez em Aparência; abre pelo store. */
export function ThemeEditorHost({ onSaved, ...rest }: ThemeEditorProps) {
  const draft = useThemeEditorStore((s) => s.history?.present ?? null)
  const changed = useThemeEditorStore((s) => (s.history?.past.length ?? 0) > 0)
  const [asking, setAsking] = useState<'remove' | 'leave' | null>(null)
  const close = useThemeEditorStore((s) => s.close)
  if (!draft) return null
  if (asking === 'remove') {
    return (
      <ConfirmSheet title={`Apagar "${draft.name}"?`} confirmLabel="Apagar tema" onClose={() => setAsking(null)} onConfirm={async () => void ((await useCustomThemesStore.getState().remove(draft.id)) && close())}>
        O tema some da sua conta em todos os aparelhos.
      </ConfirmSheet>
    )
  }
  if (asking === 'leave') {
    return (
      <ConfirmSheet title="Sair sem salvar?" confirmLabel="Sair sem salvar" onClose={() => setAsking(null)} onConfirm={async () => close()}>
        As mudanças neste tema se perdem.
      </ConfirmSheet>
    )
  }
  const saved = (theme: CustomTheme): void => {
    close()
    onSaved(theme)
  }
  return <Editor draft={draft} onClose={() => (changed ? setAsking('leave') : close())} onRemove={() => setAsking('remove')} onSaved={saved} {...rest} />
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  content: { flex: 1, width: '100%', maxWidth: MAX_CONTENT_WIDTH, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.lg, paddingRight: spacing.xs, paddingVertical: spacing.xs },
  title: { flex: 1, color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  name: { color: colors.textMuted, fontWeight: '400' },
  demo: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  groups: { paddingHorizontal: spacing.lg },
  footer: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderSubtle },
  hint: { color: colors.textMuted, fontSize: fontSize.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  error: { color: colors.textDanger, fontSize: fontSize.sm }
})
