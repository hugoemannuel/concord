import { StyleSheet, View } from 'react-native'
import { spacing } from '../../../../shared/theme/tokens'
import { Input } from '../../../../shared/ui/Input'
import { moveAt, removeAt, replaceAt } from '../../lib/draft'
import { LIMITS } from '../../lib/limits'
import { AddRow, RowControls } from './editorParts'

/** As regras que a pessoa precisa aceitar, na ordem em que aparecem. */
export function RulesEditor({ rules, onChange }: { rules: string[]; onChange: (rules: string[]) => void }) {
  return (
    <>
      {rules.map((rule, i) => (
        <View key={i}>
          <Input label={`Regra ${i + 1}`} value={rule} multiline maxLength={LIMITS.rule} placeholder="Ex.: Respeite todo mundo." style={styles.input} onChangeText={(text) => onChange(replaceAt(rules, i, text))} />
          <View style={styles.controls}>
            <RowControls name={`a regra ${i + 1}`} index={i} total={rules.length} onMove={(by) => onChange(moveAt(rules, i, by))} onRemove={() => onChange(removeAt(rules, i))} />
          </View>
        </View>
      ))}
      <AddRow title="Adicionar regra" count={rules.length} max={LIMITS.rules} onAdd={() => onChange([...rules, ''])} />
    </>
  )
}

const styles = StyleSheet.create({
  input: { minHeight: 64, textAlignVertical: 'top', paddingVertical: spacing.sm },
  controls: { alignItems: 'flex-end' }
})
