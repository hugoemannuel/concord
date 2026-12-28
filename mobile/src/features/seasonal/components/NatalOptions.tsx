import { StyleSheet, Text } from 'react-native'
import { colors, fontSize } from '../../../shared/theme/tokens'
import { Button } from '../../../shared/ui/Button'
import { SettingsBlock } from '../../../shared/ui/SettingsBlock'
import { SwitchRow } from '../../../shared/ui/SwitchRow'
import { useNatalPrefsStore } from '../store/natalPrefsStore'

interface NatalOptionsProps {
  inCall: boolean
  /** Volta para o tema de antes (reinicia o app). */
  onRestore: () => void
}

/** Configurações, Aparência: as opções do tema de Natal, só com ele em uso. */
export function NatalOptions({ inCall, onRestore }: NatalOptionsProps) {
  const { snow, fun, setSnow, setFun } = useNatalPrefsStore()
  return (
    <SettingsBlock title="Tema de Natal">
      <SwitchRow title="Neve caindo" description="Flocos de neve por cima do app." value={snow} onChange={setSnow} />
      <SwitchRow title="Papai Noel e presentes" description="O trenó passa e presentes caem de vez em quando. Toque num presente para estourar." value={fun} onChange={setFun} />
      <Text style={styles.text}>Ligado automaticamente até 5 de janeiro. Depois disso, seu tema de antes volta sozinho.</Text>
      {inCall ? <Text style={styles.text}>Saia da chamada para trocar o tema: o app precisa reiniciar.</Text> : null}
      <Button title="Voltar para o meu tema" variant="secondary" disabled={inCall} onPress={onRestore} />
    </SettingsBlock>
  )
}

const styles = StyleSheet.create({ text: { color: colors.textMuted, fontSize: fontSize.sm } })
