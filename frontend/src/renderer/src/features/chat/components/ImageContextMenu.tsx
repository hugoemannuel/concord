import { useRef } from 'react'
import { canCopyImage } from '../lib/attachments'
import { downloadAttachment } from '../lib/downloadFile'
import { copyImage } from '../lib/imageClipboard'
import { useImageMenuStore } from '../store/imageMenuStore'
import { showToast } from '../../../shared/store/toastStore'
import { useDismiss } from '../../../shared/hooks/useDismiss'
import { insideAny } from '../../../shared/lib/dismiss'

const MENU_WIDTH = 176
const MENU_HEIGHT_SINGLE = 56
const MENU_HEIGHT_DOUBLE = 96

const itemClass = 'cursor-pointer rounded px-2 py-1.5 text-left hover:bg-fg/5 disabled:opacity-50'

/** Botão direito numa imagem de chat (ver imageMenuHandler). */
function ImageContextMenu(): React.JSX.Element | null {
  const target = useImageMenuStore((s) => s.target)
  const close = useImageMenuStore((s) => s.close)
  const ref = useRef<HTMLDivElement | null>(null)

  useDismiss((node) => insideAny([ref.current], node), () => close(), { enabled: Boolean(target), on: 'window' })

  if (!target) return null

  const canCopy = canCopyImage(target.contentType)
  const menuHeight = canCopy ? MENU_HEIGHT_DOUBLE : MENU_HEIGHT_SINGLE
  const left = Math.min(target.x, window.innerWidth - MENU_WIDTH - 8)
  const top = Math.min(target.y, window.innerHeight - menuHeight)

  const copy = (): void => {
    close()
    copyImage(target.attachmentId, target.contentType).then(
      () => showToast.success('Imagem copiada.'),
      () => showToast.error('Não deu para copiar a imagem.')
    )
  }

  const download = (): void => {
    close()
    downloadAttachment({ id: target.attachmentId, filename: target.filename }).catch(() =>
      showToast.error('Não deu para baixar a imagem.')
    )
  }

  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Opções da imagem"
      style={{ left, top, width: MENU_WIDTH }}
      className="fixed z-[80] flex flex-col gap-1 rounded-lg border border-subtle bg-floating p-2 text-ds-sm text-normal shadow-2xl"
    >
      {canCopy && (
        <button role="menuitem" onClick={copy} className={itemClass}>
          Copiar imagem
        </button>
      )}
      <button role="menuitem" onClick={download} className={itemClass}>
        Baixar imagem
      </button>
    </div>
  )
}

export default ImageContextMenu
