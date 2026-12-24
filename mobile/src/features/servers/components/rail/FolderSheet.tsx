import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { newUuid } from '../../../../shared/lib/uuid'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../../shared/theme/tokens'
import { Button } from '../../../../shared/ui/Button'
import { Input } from '../../../../shared/ui/Input'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import type { Server } from '../../api/servers'
import { createFolderInLayout } from '../../lib/folderLayout'
import { DEFAULT_FOLDER_NAME, MAX_FOLDER_NAME_LENGTH, renameFolder, type RailLayoutItem } from '../../lib/serverRailLayout'
import { useServerLayoutStore } from '../../store/serverLayoutStore'
import type { RailTarget } from './RailMenu'

/** Criar uma pasta (a partir de um servidor) ou mudar o nome de uma que já existe. */
export function FolderSheet({ target, items, servers, onClose }: { target: RailTarget; items: RailLayoutItem[]; servers: Server[]; onClose: () => void }) {
  const creating = target.kind === 'server'
  const [name, setName] = useState(creating ? '' : target.name)
  const [selected, setSelected] = useState<string[]>(creating ? [target.id] : [])
  const toggle = (id: string): void => setSelected((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]))
  const submit = (): void => {
    const next = creating ? createFolderInLayout(items, newUuid(), name, selected) : renameFolder(items, target.id, name)
    void useServerLayoutStore.getState().save(next)
    onClose()
  }
  return (
    <ModalSheet title={creating ? 'Criar pasta de servidores' : 'Editar pasta de servidores'} onClose={onClose}>
      <Input label="Nome da pasta" value={name} placeholder={DEFAULT_FOLDER_NAME} maxLength={MAX_FOLDER_NAME_LENGTH} onChangeText={setName} />
      {creating ? (
        <View style={styles.field}>
          <Text style={styles.label}>Servidores na pasta</Text>
          <View style={styles.list}>
            {servers.map((server) => {
              const checked = selected.includes(server.id)
              return (
                <Pressable key={server.id} accessibilityRole="checkbox" accessibilityLabel={server.name} accessibilityState={{ checked }} onPress={() => toggle(server.id)} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
                  <Text numberOfLines={1} style={styles.name}>
                    {server.name}
                  </Text>
                  <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={20} color={checked ? colors.textStrong : colors.interactiveMuted} />
                </Pressable>
              )
            })}
          </View>
        </View>
      ) : null}
      <Button title="Salvar" variant="contrast" disabled={creating && selected.length === 0} onPress={submit} />
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.sm },
  label: { color: colors.textMuted, fontSize: fontSize.sm, fontWeight: '500' },
  list: { borderRadius: radius.md, backgroundColor: colors.bgInput, overflow: 'hidden' },
  row: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md },
  name: { flex: 1, color: colors.textNormal, fontSize: fontSize.md },
  pressed: { opacity: 0.75 }
})
