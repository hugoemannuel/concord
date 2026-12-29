import { useState } from 'react'
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native'
import { colors, fontSize, radius, spacing, veil } from '../../../../shared/theme/tokens'
import { IconButton } from '../../../../shared/ui/IconButton'
import { MenuItem, MenuList } from '../../../../shared/ui/MenuItem'
import { ModalSheet } from '../../../../shared/ui/ModalSheet'
import type { BotRule } from '../../api/rules'
import { triggerPhrase } from '../../lib/phrase'
import type { Places } from '../../lib/places'
import { RulePhrase, ruleText } from './RulePhrase'

export type RuleRowAction = 'edit' | 'duplicate' | 'delete'

interface RuleRowProps {
  rule: BotRule
  rules: BotRule[]
  places: Places | null
  busy: boolean
  onToggle: () => void
  onAction: (action: RuleRowAction) => void
}

/** As ações de uma regra (os três pontinhos). */
function RowMenu({ name, onAction, onClose }: { name: string; onAction: RuleRowProps['onAction']; onClose: () => void }) {
  const pick = (action: RuleRowAction) => () => {
    onClose()
    onAction(action)
  }
  return (
    <ModalSheet title={name} onClose={onClose}>
      <MenuList label={`Ações de ${name}`}>
        <MenuItem icon="create-outline" label="Editar e testar" onPress={pick('edit')} />
        <MenuItem icon="copy-outline" label="Duplicar" onPress={pick('duplicate')} />
        <MenuItem icon="trash-outline" label="Apagar" tone="danger" onPress={pick('delete')} />
      </MenuList>
    </ModalSheet>
  )
}

/** Uma regra na lista: a frase, ligada ou não e o motivo se ela falhou. */
export function RuleRow({ rule, rules, places, busy, onToggle, onAction }: RuleRowProps) {
  const [menu, setMenu] = useState(false)
  const name = rule.name || triggerPhrase(rule.trigger, rules)
  const error = rule.enabled ? rule.status?.last_error : null
  return (
    <View style={[styles.box, error ? styles.failed : null]}>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" accessibilityLabel={ruleText({ rule, rules, places })} accessibilityHint="Editar e testar" onPress={() => onAction('edit')} style={({ pressed }) => [styles.open, !rule.enabled && styles.off, pressed && styles.pressed]}>
          <RulePhrase rule={rule} rules={rules} places={places} />
          {rule.name ? (
            <Text numberOfLines={1} style={styles.name}>
              {rule.name}
            </Text>
          ) : null}
        </Pressable>
        <Switch accessibilityLabel={`Ligar: ${name}`} disabled={busy} value={rule.enabled} onValueChange={onToggle} trackColor={{ true: colors.brand, false: colors.interactiveMuted }} thumbColor={colors.white} />
        <IconButton icon="ellipsis-vertical" label={`Mais ações de ${name}`} onPress={() => setMenu(true)} />
      </View>
      {error ? <Text style={styles.error}>Falhou da última vez: {error}</Text> : null}
      {menu ? <RowMenu name={name} onAction={onAction} onClose={() => setMenu(false)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.xs, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.borderSubtle, backgroundColor: veil(0.03) },
  failed: { borderColor: colors.red },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  open: { flex: 1, minHeight: 48, justifyContent: 'center', gap: 2, padding: spacing.xs },
  pressed: { opacity: 0.75 },
  off: { opacity: 0.6 },
  name: { color: colors.textMuted, fontSize: fontSize.xs },
  error: { paddingHorizontal: spacing.xs, color: colors.textDanger, fontSize: fontSize.xs }
})
