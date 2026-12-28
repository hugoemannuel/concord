import type { ReactNode } from 'react'
import { ScrollView, StyleSheet } from 'react-native'
import { spacing } from '../theme/tokens'
import { Sheet } from './sheet/Sheet'
import { SheetHeader } from './sheet/SheetHeader'

interface ModalSheetProps {
  title: string
  /** Sem ele (ex.: salvando) o modal não fecha por toque fora, voltar ou X. */
  onClose?: () => void
  /** O Voltar do Android, quando ele não fecha a folha (ex.: do detalhe para a lista). */
  onBack?: () => void
  children: ReactNode
}

/** Modal do celular: folha de baixo com título e X (os modais do desktop viram folhas no celular). */
export function ModalSheet({ title, onClose, onBack, children }: ModalSheetProps) {
  return (
    <Sheet closeLabel={`Fechar ${title}`} onClose={onClose} onBack={onBack} header={<SheetHeader title={title} onClose={onClose} />}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  // Encolhe quando a folha chega na altura máxima: o conteúdo comprido rola em vez de sair da tela.
  scroll: { flexGrow: 0, flexShrink: 1 },
  body: { gap: spacing.lg, paddingVertical: spacing.md }
})
