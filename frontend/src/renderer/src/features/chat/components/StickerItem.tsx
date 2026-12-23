import type { ServerSticker } from '../api/stickers'
import { useStickerSrc } from '../hooks/useStickerSrc'
import { TrashIcon } from '../../../shared/ui/icons'
import { previewKeyProps } from '../../emojis/lib/gridNav'
import { EXTERNAL_REASON } from '../../emojis/lib/pickerSections'

/** A imagem da figurinha na grade e no rodapé do seletor. */
export function StickerImage({ sticker }: { sticker: ServerSticker }): React.JSX.Element {
  const src = useStickerSrc(sticker.id)
  if (!src) return <div className="h-10 w-10 animate-pulse rounded bg-fg/10" />
  return <img src={src} alt={sticker.name} loading="lazy" decoding="async" className="h-full w-full object-contain" draggable={false} />
}

/** Uma figurinha da grade: clicar envia; a lixeira aparece para quem pode apagar. */
export default function StickerItem({
  sticker,
  disabled,
  canDelete,
  onSelect,
  onDelete
}: {
  sticker: ServerSticker
  disabled: boolean
  canDelete: boolean
  onSelect: (stk: ServerSticker) => void
  onDelete: (stk: ServerSticker) => void
}): React.JSX.Element {
  return (
    <div className="group relative flex aspect-square items-center justify-center rounded-xl bg-fg/5 p-1 transition-colors hover:bg-fg/10">
      <button
        type="button"
        title={disabled ? EXTERNAL_REASON : sticker.name}
        aria-label={sticker.name}
        aria-disabled={disabled || undefined}
        onClick={() => {
          if (!disabled) onSelect(sticker)
        }}
        className={`focus-ring flex h-full w-full items-center justify-center rounded-lg ${
          disabled ? 'cursor-not-allowed opacity-40' : 'cursor-pointer'
        }`}
        {...previewKeyProps(sticker.id)}
      >
        <StickerImage sticker={sticker} />
      </button>
      {canDelete && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onDelete(sticker)
          }}
          title="Excluir figurinha"
          aria-label="Excluir figurinha"
          className="focus-ring absolute right-1 top-1 rounded-md bg-black/80 p-1 text-danger opacity-80 hover:opacity-100 focus-visible:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-80"
        >
          <TrashIcon aria-hidden className="h-3 w-3" />
        </button>
      )}
    </div>
  )
}
