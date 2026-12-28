import type { ReactNode } from 'react'
import { Sheet } from '../../../../shared/ui/sheet/Sheet'
import { SheetHeader } from '../../../../shared/ui/sheet/SheetHeader'

/**
 * Folha de baixo para listas longas: o conteúdo é a própria lista, que rola e só desenha o que aparece. O ModalSheet põe
 * tudo num ScrollView e desenharia todos de uma vez.
 */
export function ListSheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <Sheet closeLabel={`Fechar ${title}`} onClose={onClose} height="85%" header={<SheetHeader title={title} onClose={onClose} />}>
      {children}
    </Sheet>
  )
}
