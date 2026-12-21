import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Input } from '../../../../shared/ui/Input'
import type { ChannelType } from '../../api/channels'
import type { ChannelRules } from '../../lib/channelForm'
import { MAX_USER_LIMIT, parseUserLimit } from '../../lib/voiceCapacity'

interface ChannelRulesFieldsProps {
  type: ChannelType
  value: ChannelRules
  onChange: (value: ChannelRules) => void
}

/** Quem cabe e quem entra no canal: vale ao criar e ao editar. */
export function ChannelRulesFields({ type, value, onChange }: ChannelRulesFieldsProps) {
  if (type !== 'voice') return null
  return (
    <View style={styles.field}>
      <Input
        label="Limite de pessoas"
        placeholder="Sem limite"
        keyboardType="number-pad"
        maxLength={2}
        value={value.userLimit ? String(value.userLimit) : ''}
        onChangeText={(text) => onChange({ ...value, userLimit: parseUserLimit(text) })}
      />
      <Text style={styles.hint}>
        {`De 1 a ${MAX_USER_LIMIT}; vazio deixa sem limite. Quem tem Mover membros entra mesmo com o canal cheio, e ninguém cai se o limite diminuir.`}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs },
  hint: { color: colors.textMuted, fontSize: fontSize.sm }
})
