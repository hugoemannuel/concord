import { useEffect, useRef } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { UnsavedBar } from '../../../shared/ui/UnsavedBar'
import { STARTERS } from '../../appearance/lib/starters'
import { useServersStore } from '../../servers/store/serversStore'
import { ChipGroup } from '../../settings/components/profile/controls'
import type { ServerTheme } from '../api/serverProfile'
import { useProfileDraft } from '../hooks/useProfileDraft'
import { DEFAULT_SERVER_THEME, pickStarter, removeImage, sameTheme } from '../lib/themeCustom'
import { ImageButtons } from './ImageButtons'
import { CustomColorsField } from './look/CustomColorsField'
import { ImageControls } from './look/ImageControls'
import { LookPreview } from './look/LookPreview'

const OPTIONS = [{ id: '', label: 'Nenhum' }, ...STARTERS.map(({ id, label }) => ({ id, label }))]

interface FieldProps {
  theme: ServerTheme
  onChange: (next: ServerTheme) => void
}

/** Volta tudo (tema, cores e imagem) no rascunho; como o resto, só vale ao salvar. */
function RestoreDefault({ theme, onChange }: FieldProps) {
  return (
    <View style={styles.restore}>
      <Button title="Restaurar padrão" variant="secondary" disabled={sameTheme(theme, DEFAULT_SERVER_THEME)} onPress={() => onChange(DEFAULT_SERVER_THEME)} />
      <Text style={styles.hint}>Tira o tema, as cores e a imagem. Só vale depois de salvar.</Text>
    </View>
  )
}

/** Seção "Fundo": o que quem está no servidor vê atrás dos canais e do chat. */
export function LookSection({ serverId }: { serverId: string }) {
  const serverName = useServersStore((s) => s.servers.find((sv) => sv.id === serverId)?.name ?? '')
  const form = useProfileDraft(serverId)
  const { draft } = form
  // O envio demora: a imagem entra no fundo como ele estiver quando ela chegar.
  const latest = useRef(DEFAULT_SERVER_THEME)
  useEffect(() => {
    if (draft) latest.current = draft.theme
  }, [draft])
  if (!draft) return <ActivityIndicator color={colors.textMuted} />
  const { theme } = draft
  const change = (next: ServerTheme): void => form.change({ theme: next })
  const save = async (): Promise<void> => {
    if (await form.save()) showToast('Fundo atualizado!')
  }
  return (
    <View style={styles.section}>
      <LookPreview theme={theme} banner={draft.banner} serverName={serverName} />
      <SettingsBlock title="Tema de fundo" hint="Cada membro vê este fundo enquanto está no servidor; quem preferir desliga em Aparência, nas Configurações.">
        <ChipGroup label="Ponto de partida do fundo" options={OPTIONS} value={theme.starter} onPick={(starter) => change(pickStarter(theme, starter))} />
        <CustomColorsField theme={theme} onChange={change} />
      </SettingsBlock>
      <SettingsBlock title="Imagem de fundo">
        <ImageButtons serverId={serverId} use="still" hasImage={Boolean(theme.image)} onImage={({ url }) => change({ ...latest.current, image: url })} onRemove={() => change(removeImage(theme))} />
        {theme.image ? <ImageControls theme={theme} onChange={change} /> : null}
      </SettingsBlock>
      <RestoreDefault theme={theme} onChange={change} />
      {form.dirty ? <UnsavedBar saving={form.saving} onReset={form.reset} onSave={() => void save()} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.xl },
  restore: { alignItems: 'flex-start', gap: spacing.sm },
  hint: { color: colors.textMuted, fontSize: fontSize.xs }
})
