import { StyleSheet, Text, View } from 'react-native'
import { colors, fontSize, spacing } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { ModalSheet } from '../../../shared/ui/ModalSheet'

/**
 * Desbanir quem tem registro de má conduta deste servidor: desbanir não apaga o
 * registro sozinho, então pergunta se quer retirar também (o UnbanDialog do desktop).
 */
export function UnbanSheet({ name, onConfirm, onClose }: { name: string; onConfirm: (withdraw: boolean) => void; onClose: () => void }) {
  return (
    <ModalSheet title={`Desbanir ${name}`} onClose={onClose}>
      <Text style={styles.text}>
        <Text style={styles.strong}>{name}</Text> tem um registro de má conduta feito por este servidor. Desbanir não apaga o registro: ele continua aparecendo para a moderação de outros servidores quando a pessoa pedir para entrar.
      </Text>
      <Text style={styles.text}>Quer retirar o registro também?</Text>
      <View style={styles.actions}>
        <Button title="Desbanir e retirar" variant="danger" onPress={() => onConfirm(true)} />
        <Button title="Só desbanir" variant="secondary" onPress={() => onConfirm(false)} />
        <Button title="Cancelar" variant="secondary" onPress={onClose} />
      </View>
    </ModalSheet>
  )
}

const styles = StyleSheet.create({
  text: { color: colors.textNormal, fontSize: fontSize.sm },
  strong: { fontWeight: '700', color: colors.textStrong },
  actions: { gap: spacing.sm }
})
