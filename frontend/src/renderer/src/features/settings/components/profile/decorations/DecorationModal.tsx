import { useState } from 'react'
import Button from '../../../../../shared/ui/Button'
import { DiceIcon } from '../../../../../shared/ui/icons'
import Modal from '../../../../../shared/ui/Modal'
import {
  DECORATION_NONE_ID,
  decorationById,
  decorationUrl,
  surpriseDecoration,
  type DecorationFilter
} from '../../../../profile/lib/decorationCatalog'
import DecorationGrid from './DecorationGrid'
import DecorationPreview from './DecorationPreview'

function resolvePreviewState(
  selectedId: string | null,
  allowInherit: boolean,
  globalId: string | null | undefined
): {
  mode: 'none' | 'inherit' | 'preset'
  presetId: string | null
  url: string | null
} {
  if (allowInherit && selectedId === null) {
    const fallbackId = globalId ?? null
    return {
      mode: 'inherit',
      presetId: fallbackId,
      url: decorationUrl(fallbackId)
    }
  }
  if (!selectedId || selectedId === DECORATION_NONE_ID) {
    return { mode: 'none', presetId: null, url: null }
  }
  return { mode: 'preset', presetId: selectedId, url: decorationUrl(selectedId) }
}

/**
 * Modal "Mudar moldura de avatar" estilo Discord: catálogo com busca, filtros,
 * prévia grande + miniaturas com status, "Surpreenda-me" e "Aplicar" (salva
 * na hora quando confirma).
 */
export default function DecorationModal({
  name,
  avatarUrl,
  initialId,
  allowInherit = false,
  globalId,
  busy = false,
  onApply,
  onClose
}: {
  name: string
  avatarUrl?: string | null
  /** ID atual (no modo servidor: null = herdado, 'none' = desligado, '<id>' = preset). */
  initialId: string | null
  allowInherit?: boolean
  globalId?: string | null
  busy?: boolean
  onApply: (nextId: string | null) => void
  onClose: () => void
}): React.JSX.Element {
  const [selectedId, setSelectedId] = useState<string | null>(initialId)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<DecorationFilter>('all')

  const preview = resolvePreviewState(selectedId, allowInherit, globalId)
  const preset = decorationById(preview.presetId)

  return (
    <Modal open title="Mudar moldura de avatar" onClose={busy ? undefined : onClose} xl>
      <div className="flex min-h-0 flex-col gap-4">
        <div className="grid min-h-0 gap-5 md:grid-cols-[minmax(0,1.25fr)_minmax(260px,0.85fr)]">
          <div className="order-2 flex min-h-0 max-h-[52vh] flex-col md:order-1 md:max-h-[58vh]">
            <DecorationGrid
              selectedId={selectedId}
              allowInherit={allowInherit}
              query={query}
              filter={filter}
              onQueryChange={setQuery}
              onFilterChange={setFilter}
              onSelect={setSelectedId}
            />
          </div>
          <div className="order-1 md:order-2">
            <DecorationPreview
              name={name}
              avatarUrl={avatarUrl}
              decorationUrl={preview.url}
              preset={preset}
              mode={preview.mode}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-subtle pt-4">
          <Button
            type="button"
            variant="ghost"
            disabled={busy}
            className="inline-flex min-h-10 items-center gap-1.5"
            onClick={() => setSelectedId(surpriseDecoration(selectedId).id)}
          >
            <DiceIcon size={16} />
            Surpreenda-me
          </Button>
          <div className="ml-auto flex items-center gap-2">
            <Button type="button" variant="ghost" disabled={busy} onClick={onClose}>
              Cancelar
            </Button>
            <Button
              type="button"
              variant="primary"
              loading={busy}
              disabled={busy}
              onClick={() => onApply(selectedId)}
            >
              {busy ? 'Salvando…' : 'Aplicar'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
