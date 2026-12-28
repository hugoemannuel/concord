import { useState } from 'react'
import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { PermissionList } from '../../../servers/components/roles/PermissionList'
import { ChipGroup } from '../../../settings/components/profile/controls'
import { BOT_PRESETS, permissionSummary, presetOf } from '../../lib/botPermissions'

interface BotPermissionPickerProps {
  value: number
  saving: boolean
  onSave: (permissions: number) => void
}

/** Uma por uma: nada vale até o Salvar. */
function OneByOne({ value, saving, onSave, onClose }: BotPermissionPickerProps & { onClose: () => void }) {
  const [custom, setCustom] = useState(value)
  const save = (): void => {
    onSave(custom)
    onClose()
  }
  return (
    <>
      <PermissionList value={custom} onChange={setCustom} canToggle={() => true} />
      <Button title="Salvar permissões" loading={saving} onPress={save} />
      <Button title="Cancelar" variant="secondary" onPress={onClose} />
    </>
  )
}

/** O que o bot pede para poder fazer: três conjuntos prontos ou uma por uma. */
export function BotPermissionPicker({ value, saving, onSave }: BotPermissionPickerProps) {
  const [open, setOpen] = useState(false)
  const preset = presetOf(value)
  const pick = (id: string): void => {
    setOpen(false)
    const picked = BOT_PRESETS.find((p) => p.id === id)
    if (picked && picked !== preset) onSave(picked.permissions)
  }
  return (
    <>
      <ChipGroup label="O que o bot pede" options={BOT_PRESETS} value={preset?.id ?? ''} onPick={pick} />
      <Text style={styles.muted}>{preset ? preset.description : `Escolha própria: ${permissionSummary(value)}.`}</Text>
      {open ? (
        <OneByOne value={value} saving={saving} onSave={onSave} onClose={() => setOpen(false)} />
      ) : (
        <Button title="Escolher uma por uma" variant="secondary" onPress={() => setOpen(true)} />
      )}
    </>
  )
}

const styles = StyleSheet.create({ muted: { color: colors.textMuted, fontSize: fontSize.sm } })
