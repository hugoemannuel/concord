import { Ionicons } from '@expo/vector-icons'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { showToast } from '../../../shared/store/toastStore'
import { colors, fontSize, MIN_TOUCH, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { useAuthStore } from '../../auth/store/authStore'
import { getMyServerTags, type MyServerTags } from '../api/serverProfile'
import { chooseMyTag } from '../lib/draftRequests'
import { useServerTagStore } from '../store/serverTagStore'
import { ServerTagPreview } from './ServerTagChip'

/** Configurações › Perfis: qual tag de servidor mostrar (uma por vez). */
export function MyServerTagPicker() {
  const me = useAuthStore((s) => s.user?.id)
  const [mine, setMine] = useState<MyServerTags | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let cancelled = false
    getMyServerTags()
      .then((tags) => !cancelled && setMine(tags))
      .catch(() => !cancelled && setMine({ current: null, options: [] }))
    return () => {
      cancelled = true
    }
  }, [])
  if (!mine) return null
  const choose = async (serverId: string | null): Promise<void> => {
    setBusy(true)
    try {
      const current = await chooseMyTag(serverId)
      setMine({ ...mine, current })
      if (me) useServerTagStore.getState().setUserTag(me, current)
    } catch {
      showToast('Não foi possível trocar a tag. Tente de novo.', 'error')
    } finally {
      setBusy(false)
    }
  }
  return (
    <SettingsBlock title="Tag do servidor" hint="Mostre a tag de um dos seus servidores ao lado do seu nome, em qualquer lugar. Se o servidor mudar o nome da tag, é só escolher de novo aqui.">
      {mine.options.length === 0 ? <Text style={styles.muted}>Nenhum dos seus servidores tem tag ainda.</Text> : null}
      {mine.options.map((option) => {
        const on = mine.current?.server_id === option.server_id
        return (
          <Pressable key={option.server_id} accessibilityRole="button" accessibilityLabel={`${option.server_name}, tag ${option.name}`} accessibilityState={{ selected: on, disabled: busy }} disabled={busy} onPress={() => void choose(on ? null : option.server_id)} style={[styles.row, on && styles.on]}>
            <Avatar name={option.server_name} uri={option.server_icon_url} size={32} square />
            <Text numberOfLines={1} style={styles.name}>
              {option.server_name}
            </Text>
            <ServerTagPreview tag={option} />
            {on ? <Ionicons name="checkmark" size={18} color={colors.textStrong} /> : null}
          </Pressable>
        )
      })}
      {mine.current ? <Text style={styles.muted}>Clique na tag em uso para deixar de usar.</Text> : null}
    </SettingsBlock>
  )
}

const styles = StyleSheet.create({
  row: { minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: colors.bgSurface },
  on: { borderColor: colors.textStrong },
  name: { flex: 1, minWidth: 0, color: colors.textStrong, fontSize: fontSize.sm, fontWeight: '500' },
  muted: { color: colors.textMuted, fontSize: fontSize.sm }
})
