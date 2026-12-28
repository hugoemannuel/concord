import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, radius, spacing } from '../../../shared/theme/tokens'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { UnsavedBar } from '../../../shared/ui/UnsavedBar'
import { STARTERS } from '../../appearance/lib/starters'
import { ChipGroup, RangeField } from '../../settings/components/profile/controls'
import type { ServerTheme } from '../api/serverProfile'
import { useProfileDraft } from '../hooks/useProfileDraft'
import { serverBackdrop } from '../lib/serverBackdrop'
import { serverThemeInput } from '../lib/serverThemeInput'
import { pickStarter, removeImage } from '../lib/themeCustom'
import { ImageButtons } from './ImageButtons'
import { BackdropArt } from './ServerBackdrop'

const OPTIONS = [{ id: '', label: 'Nenhum' }, ...STARTERS.map(({ id, label }) => ({ id, label }))]

function LookPreview({ theme }: { theme: ServerTheme }) {
  const input = serverThemeInput(theme)
  return (
    <View accessibilityLabel="Prévia" style={styles.preview}>
      {input ? <BackdropArt look={serverBackdrop(input, { background: colors.bgPrimary, text: colors.textMuted })} /> : null}
      <Text style={styles.name}># geral</Text>
      <Text style={styles.text}>Assim o fundo aparece atrás dos canais e do chat.</Text>
    </View>
  )
}

/** Seção "Fundo": o que quem está no servidor vê atrás dos canais e do chat. */
export function LookSection({ serverId }: { serverId: string }) {
  const form = useProfileDraft(serverId)
  const { draft } = form
  if (!draft) return <ActivityIndicator color={colors.textMuted} />
  const { theme } = draft
  const change = (next: ServerTheme): void => form.change({ theme: next })
  const save = async (): Promise<void> => {
    if (await form.save()) showToast('Fundo atualizado!')
  }
  return (
    <View style={styles.section}>
      <LookPreview theme={theme} />
      <SettingsBlock title="Tema de fundo" hint="Cada membro vê este fundo enquanto está no servidor; quem preferir desliga em Aparência, nas Configurações.">
        <ChipGroup label="Ponto de partida do fundo" options={OPTIONS} value={theme.starter} onPick={(starter) => change(pickStarter(theme, starter))} />
      </SettingsBlock>
      <SettingsBlock title="Imagem de fundo">
        <ImageButtons serverId={serverId} aspect={[9, 16]} hasImage={Boolean(theme.image)} onImage={(image) => change({ ...theme, image })} onRemove={() => change(removeImage(theme))} />
        {theme.image ? <RangeField label="Escurecer a imagem" value={theme.dim} min={0} max={100} step={10} display={`${theme.dim}%`} onChange={(dim) => change({ ...theme, dim })} /> : null}
      </SettingsBlock>
      {form.dirty ? <UnsavedBar saving={form.saving} onReset={form.reset} onSave={() => void save()} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.xl },
  preview: { minHeight: 140, justifyContent: 'flex-end', gap: spacing.xs, padding: spacing.md, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgPrimary },
  name: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  text: { color: colors.textMuted, fontSize: fontSize.sm }
})
