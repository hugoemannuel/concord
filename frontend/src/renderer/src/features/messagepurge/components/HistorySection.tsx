import { useState } from 'react'
import Button from '../../../shared/ui/Button'
import PurgeMessagesModal from './PurgeMessagesModal'

/** Configurações → Privacidade → Histórico: abre a limpeza das próprias mensagens. */
export default function HistorySection({ title }: { title: React.ReactNode }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <section className="border-b border-subtle pb-6">
      {title}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-60 text-ds-md text-secondary">
          Apague as mensagens que você enviou, em todo lugar ou só num servidor ou numa DM.
        </p>
        <Button variant="danger" size="sm" onClick={() => setOpen(true)} className="min-h-10">
          Apagar minhas mensagens
        </Button>
      </div>
      {open && <PurgeMessagesModal onClose={() => setOpen(false)} />}
    </section>
  )
}
