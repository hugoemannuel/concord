import { Ionicons } from '@expo/vector-icons'
import { router } from 'expo-router'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { colors, radius, spacing } from '../../../shared/theme/tokens'
import { Avatar } from '../../../shared/ui/Avatar'
import { useCallVisit, useRailVisits } from '../hooks/useGuestVisits'
import { GUEST_COPY } from '../lib/guestCopy'
import { visitPath } from '../lib/guestVisits'

const SIZE = 48

/**
 * Seção "Visitas" do trilho: cada acesso de visitante ativo é o ícone do servidor que convidou, com um anel âmbar.
 * Abre só a call do convite. Sem visita, não mostra nada.
 */
export function GuestVisitsRail() {
  const visits = useRailVisits()
  const inCall = useCallVisit()?.server_id
  if (visits.length === 0) return null
  return (
    <View accessibilityLabel={GUEST_COPY.railSection} style={styles.section}>
      <View style={styles.divider} />
      <Text style={styles.heading}>{GUEST_COPY.railSection}</Text>
      {visits.map((visit) => (
        <Pressable key={visit.server_id} accessibilityRole="button" accessibilityLabel={GUEST_COPY.railLabel(visit.server_name)} onPress={() => router.push(visitPath(visit.server_id) as never)} style={({ pressed }) => [styles.ring, pressed && styles.pressed]}>
          <Avatar name={visit.server_name} uri={visit.server_icon_url} size={SIZE} square />
          {visit.server_id === inCall ? (
            <View style={styles.voice}>
              <Ionicons name="volume-high" size={12} color={colors.white} />
            </View>
          ) : null}
        </Pressable>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { alignItems: 'center', gap: spacing.sm },
  divider: { width: 32, height: 2, borderRadius: 1, backgroundColor: colors.borderSubtle },
  heading: { color: colors.textWarning, fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  ring: { padding: 2, borderRadius: radius.lg + 4, borderWidth: 2, borderColor: colors.textWarning },
  voice: { position: 'absolute', right: -4, bottom: -4, width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.greenStrong },
  pressed: { opacity: 0.8 }
})
