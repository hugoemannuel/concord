import { Image, StyleSheet, Text, View } from 'react-native'
import { colors, darkColors, fontSize, radius, spacing, veil } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { IconButton } from '../../../shared/ui/IconButton'
import { addProofs, MAX_PROOFS, type ProofImage } from '../lib/conductForm'
import { pickProofs } from '../lib/pickProofs'

interface ProofPickerProps {
  proofs: ProofImage[]
  onChange: (proofs: ProofImage[]) => void
  onError: (message: string | null) => void
  disabled?: boolean
}

/** Escolhe de 1 a 4 imagens de prova, com a prévia e o botão de remover de cada uma. */
export function ProofPicker({ proofs, onChange, onError, disabled = false }: ProofPickerProps) {
  const pick = async (): Promise<void> => {
    const result = addProofs(proofs, await pickProofs())
    onChange(result.proofs)
    onError(result.error ?? null)
  }
  const remove = (index: number): void => {
    onChange(proofs.filter((_, i) => i !== index))
    onError(null)
  }
  return (
    <View style={styles.box}>
      {proofs.length > 0 ? (
        <View accessibilityLabel="Provas escolhidas" style={styles.list}>
          {proofs.map((proof, i) => (
            <View key={`${proof.uri}-${i}`} style={styles.item}>
              <Image source={{ uri: proof.uri }} accessibilityLabel={`Prova ${i + 1}`} style={styles.image} />
              <View style={styles.remove}>
                <IconButton icon="close" label={`Remover prova ${i + 1}`} onMedia onPress={() => remove(i)} />
              </View>
            </View>
          ))}
        </View>
      ) : null}
      <Button title="Adicionar prova" variant="secondary" disabled={disabled || proofs.length >= MAX_PROOFS} onPress={() => void pick()} />
      <Text style={styles.count}>
        {proofs.length}/{MAX_PROOFS} imagens · até 5 MB cada
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { gap: spacing.sm },
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  item: { width: 96, height: 96, borderRadius: radius.md, overflow: 'hidden', backgroundColor: veil(0.06) },
  image: { width: '100%', height: '100%' },
  remove: { position: 'absolute', top: 0, right: 0, borderBottomLeftRadius: radius.md, backgroundColor: darkColors.bgFloating },
  count: { color: colors.textMuted, fontSize: fontSize.xs }
})
