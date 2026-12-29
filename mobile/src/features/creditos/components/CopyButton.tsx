import { View } from 'react-native'
import { Button } from '../../../shared/ui/Button'
import { passo } from './passos'

interface CopyButtonProps {
  /** Quem é este botão entre os que copiam na mesma tela. */
  id: string
  label: string
  text: string
  /** O botão que mostra "Copiado" agora (null = nenhum). */
  copied: string | null
  onCopy: (id: string, text: string) => void
}

/** Botão que copia e mostra "Copiado" por um instante. */
export function CopyButton({ id, label, text, copied, onCopy }: CopyButtonProps) {
  return (
    <View accessibilityLiveRegion="polite" style={passo.grow}>
      <Button title={copied === id ? 'Copiado' : label} variant="secondary" onPress={() => onCopy(id, text)} />
    </View>
  )
}
