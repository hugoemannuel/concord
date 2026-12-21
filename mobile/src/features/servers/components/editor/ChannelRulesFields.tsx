import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../../shared/theme/tokens'
import { Input } from '../../../../shared/ui/Input'
import { SwitchRow } from '../../../../shared/ui/SwitchRow'
import type { ChannelType } from '../../api/channels'
import type { ChannelRules } from '../../lib/channelForm'
import { MAX_USER_LIMIT, parseUserLimit } from '../../lib/voiceCapacity'

interface ChannelRulesFieldsProps {
  type: ChannelType
  value: ChannelRules
  onChange: (value: ChannelRules) => void
}

/** Quem cabe (canal de voz) e quem entra (18+) no canal: vale ao criar e ao editar. */
export function ChannelRulesFields({ type, value, onChange }: ChannelRulesFieldsProps) {
  return (
    <>
      {type === 'voice' ? <UserLimitField value={value.userLimit} onChange={(userLimit) => onChange({ ...value, userLimit })} /> : null}
      <SwitchRow
        title="Canal 18+"
        description="Antes de abrir, cada pessoa confirma que tem 18 anos ou mais. O canal continua na lista, com o selo 18+, e não aceita visitantes."
        value={value.ageRestricted}
        onChange={(ageRestricted) => onChange({ ...value, ageRestricted })}
      />
    </>
  )
}

/** "Limite de pessoas" do canal de voz: vazio = sem limite. */
function UserLimitField({ value, onChange }: { value: number; onChange: (limit: number) => void }) {
  return (
    <View style={styles.field}>
      <Input
        label="Limite de pessoas"
        placeholder="Sem limite"
        keyboardType="number-pad"
        maxLength={2}
        value={value ? String(value) : ''}
        onChangeText={(text) => onChange(parseUserLimit(text))}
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
