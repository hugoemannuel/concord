import { useState, type ReactNode } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { colors, fontSize, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { useHardwareBack } from '../../../../shared/hooks/useHardwareBack'
import { Button } from '../../../../shared/ui/Button'
import { ConfirmSheet } from '../../../../shared/ui/ConfirmSheet'
import { IconButton } from '../../../../shared/ui/IconButton'
import { KeyboardScreen } from '../../../../shared/ui/KeyboardScreen'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import { useOverwriteEditor, type OverwriteEditorSource } from '../../hooks/useOverwriteEditor'
import type { OverwriteTargetRef } from '../../lib/channelPermissions'
import { channelPermissionGroups } from '../../lib/permissionCatalog'
import { OverwriteTargets } from './OverwriteTargets'
import { TargetPermissions } from './TargetPermissions'

export interface OverwriteEditorScreenProps extends OverwriteEditorSource {
  title: string
  /** "Canal privado" ou "Categoria privada". */
  privateLabel: string
  privateHint: string
  /** O que quem está mexendo tem aqui: só mexe no que tem. */
  myPerms: number
  /** Aviso acima da opção de privado (ex.: canal vinculado à categoria). */
  notice?: ReactNode
  onBack: () => void
}

function Footer({ busy, canRemove, canSave, onRemove, onSave }: { busy: boolean; canRemove: boolean; canSave: boolean; onRemove: () => void; onSave: () => void }) {
  const insets = useSafeAreaInsets()
  return (
    <View style={[styles.footer, { paddingBottom: spacing.md + insets.bottom }]}>
      <Button title="Remover regras" variant="secondary" onPress={onRemove} disabled={busy || !canRemove} />
      <Button title={busy ? 'Salvando…' : 'Salvar'} onPress={onSave} disabled={busy || !canSave} />
    </View>
  )
}

/**
 * Permissões de um canal ou de uma categoria, em dois passos no celular: a lista (privado, adicionar membro,
 * cargos e membros) e, ao tocar num alvo, as permissões dele com negar / herdar / permitir.
 */
export function OverwriteEditorScreen({ title, privateLabel, privateHint, myPerms, notice, onBack, ...source }: OverwriteEditorScreenProps) {
  const editor = useOverwriteEditor(source)
  const [open, setOpen] = useState<OverwriteTargetRef | null>(null)
  const [leaving, setLeaving] = useState(false)
  const target = open ? editor.current : null
  const show = (ref: OverwriteTargetRef, add = false): void => {
    if (add) editor.addTarget(ref)
    else editor.select(ref)
    setOpen(ref)
  }
  const toList = (): void => {
    editor.discard()
    setOpen(null)
  }
  const back = (): void => {
    if (!target) onBack()
    else if (editor.dirty) setLeaving(true)
    else toList()
  }
  useHardwareBack(() => {
    if (!target) return false
    back()
    return true
  })
  return (
    <KeyboardScreen style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon="arrow-back" label="Voltar" onPress={back} />
        <View style={styles.titles}>
          <Text accessibilityRole="header" style={styles.title} numberOfLines={1}>
            {target ? editor.nameOf(target) : title}
          </Text>
          {target ? <Text style={styles.subtitle}>{title}</Text> : null}
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {target ? (
          <TargetPermissions groups={channelPermissionGroups(source.kind)} myPerms={myPerms} working={editor.working} busy={editor.busy} onSet={editor.setState} />
        ) : (
          <>
            {notice}
            <View style={styles.privateBox}>
              <SwitchRow title={privateLabel} description={privateHint} value={editor.isPrivate} onChange={(on) => void editor.togglePrivate(on)} disabled={editor.busy} />
            </View>
            <OverwriteTargets adding={editor.adding} onAddingChange={editor.setAdding} candidates={editor.candidates} rows={editor.allRows} onSelect={(ref) => show(ref)} onAdd={(ref) => show(ref, true)} />
          </>
        )}
      </ScrollView>
      {target ? (
        <Footer
          busy={editor.busy}
          canRemove={!!editor.saved}
          canSave={editor.dirty}
          onRemove={() => void editor.removeRules().then((ok) => ok && setOpen(null))}
          onSave={() => void editor.save()}
        />
      ) : null}
      {leaving ? (
        <ConfirmSheet title="Sair sem salvar?" confirmLabel="Sair sem salvar" onConfirm={async () => toList()} onClose={() => setLeaving(false)}>
          O que você mudou aqui vai ser perdido.
        </ConfirmSheet>
      ) : null}
    </KeyboardScreen>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bgPrimary },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, minHeight: 56 },
  titles: { flex: 1, minWidth: 0 },
  title: { color: colors.textStrong, fontSize: fontSize.lg, fontWeight: '700' },
  subtitle: { color: colors.textMuted, fontSize: fontSize.xs },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl * 2 },
  privateBox: { padding: spacing.md, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.03) },
  footer: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.md, borderTopWidth: 1, borderTopColor: colors.borderSubtle, backgroundColor: colors.bgFloating }
})
