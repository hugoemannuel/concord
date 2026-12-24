import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import { togglePermission } from '../../lib/botPermissions'
import type { InstallPlan } from '../../lib/installPlan'

interface PermissionLinesProps {
  plan: InstallPlan
  /** As que a pessoa tirou. */
  off: number
  onChange: (off: number) => void
}

/** As permissões em frases, cada uma com o interruptor para tirar. */
export function PermissionLines({ plan, off, onChange }: PermissionLinesProps) {
  const { offered, missing } = plan
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>
        O que ele vai poder fazer
      </Text>
      {offered.some((l) => l.name === 'ADMINISTRATOR') ? (
        <Text accessibilityRole="alert" style={styles.danger}>
          Este bot pede Administrador: ele vai poder fazer tudo no servidor, até apagar canais e banir pessoas. Quase nenhum bot precisa disso.
        </Text>
      ) : null}
      {offered.length === 0 ? <Text style={styles.muted}>Nenhuma permissão especial.</Text> : null}
      {offered.map((l) => (
        <SwitchRow key={l.name} title={l.label} description={l.description} value={(off & l.bit) === 0} onChange={() => onChange(togglePermission(off, l.bit))} />
      ))}
      {missing.length > 0 ? <Text style={styles.muted}>Ele também pede {missing.map((l) => l.label).join(', ')}, mas você não tem para dar.</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  title: { color: colors.textStrong, fontSize: fontSize.md, fontWeight: '700' },
  danger: { color: colors.textDanger, fontSize: fontSize.sm },
  muted: { color: colors.textMuted, fontSize: fontSize.sm }
})
