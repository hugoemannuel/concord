import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Banner } from '../../../shared/ui/Banner'
import { Button } from '../../../shared/ui/Button'
import { Input } from '../../../shared/ui/Input'
import { ModalSheet } from '../../../shared/ui/ModalSheet'
import { SelectField } from '../../../shared/ui/SelectField'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import type { ForumSettings, ForumSort } from '../api/forum'
import { useForumSettings } from '../hooks/useForumSettings'
import { useForumSettingsForm } from '../hooks/useForumSettingsForm'
import { GUIDELINES_MAX } from '../lib/forumTags'
import { SORTS } from './ForumFilters'
import { ForumSettingsWait } from './ForumSettingsWait'
import { TagsEditor } from './TagsEditor'

/** Outra pessoa salvou os ajustes com este formulário aberto: gravar por cima desfaria o que ela fez. */
function ChangedNotice({ onReload }: { onReload: () => void }) {
  return (
    <View style={styles.changed}>
      <Banner tone="info" message="Outra pessoa mudou os ajustes deste fórum. Carregue os novos antes de salvar; o que você mudou aqui se perde." />
      <Button title="Carregar os novos" variant="secondary" onPress={onReload} />
    </View>
  )
}

interface FormProps {
  settings: ForumSettings
  serverId: string | undefined
  onReload: () => void
  onSaved: () => void
  onClose: () => void
}

function SettingsForm({ settings, serverId, onReload, onSaved, onClose }: FormProps) {
  const form = useForumSettingsForm({ settings, onSaved })
  return (
    <>
      <View>
        <Input label="Diretrizes" placeholder="O que vale postar aqui e o que incluir no post." value={form.guidelines} onChangeText={form.setGuidelines} maxLength={GUIDELINES_MAX} multiline style={styles.guidelines} />
        <Text style={styles.count}>{`${form.guidelines.length}/${GUIDELINES_MAX}`}</Text>
      </View>
      <SelectField label="Ordem padrão dos posts" options={SORTS} value={form.sort} onChange={(value) => form.setSort(value as ForumSort)} />
      <TagsEditor tags={form.tags} serverId={serverId} onAdd={form.addTag} onChange={form.changeTag} onRemove={form.removeTag} />
      <SwitchRow title="Etiqueta obrigatória" description="Todo post novo precisa de pelo menos uma etiqueta." value={form.requireTag} onChange={form.setRequireTag} />
      {form.outdated ? <ChangedNotice onReload={onReload} /> : null}
      {form.error ? <Banner message={form.error} /> : null}
      <View style={styles.actions}>
        <Button title="Cancelar" variant="secondary" onPress={onClose} disabled={form.saving} />
        <Button title="Salvar" onPress={() => void form.save()} loading={form.saving} disabled={form.outdated} />
      </View>
    </>
  )
}

interface ForumSettingsSheetProps {
  channelId: string
  name: string
  serverId: string | undefined
  /** Salvou: quem abriu relê os ajustes. */
  onSaved: () => void
  onClose: () => void
}

/** Ajustes do fórum (quem gerencia o canal). O formulário espera os de agora: gravar uma cópia velha apagaria a etiqueta que outra pessoa acabou de criar. */
export function ForumSettingsSheet({ channelId, name, serverId, onSaved, onClose }: ForumSettingsSheetProps) {
  const { settings, loaded, reload } = useForumSettings(channelId)
  /** Cada carga refaz o formulário. */
  const [version, setVersion] = useState(0)
  const saved = (): void => {
    onSaved()
    onClose()
  }
  return (
    <ModalSheet title={`Ajustes de ${name}`} onClose={onClose}>
      {settings ? <SettingsForm key={version} settings={settings} serverId={serverId} onReload={() => setVersion((n) => n + 1)} onSaved={saved} onClose={onClose} /> : <ForumSettingsWait loaded={loaded} onRetry={reload} />}
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  guidelines: { minHeight: 96, paddingVertical: spacing.sm, textAlignVertical: 'top' },
  count: { color: colors.textMuted, fontSize: fontSize.xs, textAlign: 'right' },
  changed: { gap: spacing.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm }
})
