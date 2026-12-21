import Avatar from '../../../shared/ui/Avatar'
import type { Preview } from '../lib/preview'
import PreviewText from './PreviewText'
import StyledName from '../../profile/components/StyledName'
import type { RolePaint } from '../../servers/lib/rolePaint'

const IMAGE: Preview = { icon: 'image', text: 'Imagem' }

/**
 * Linha "↳ [avatar] @fulano texto…" acima de uma mensagem que responde a outra. Clicar
 * leva até a original; se ela foi excluída, mostra o aviso.
 */
function ReplyReference({
  authorName,
  authorAvatarUrl,
  authorId,
  authorPaint,
  preview,
  empty = IMAGE,
  onJump
}: {
  /** Nulo quando a mensagem original foi excluída. */
  authorName: string | null
  authorAvatarUrl?: string | null
  authorId?: string
  /** Cor do cargo mais alto do autor no servidor. */
  authorPaint?: RolePaint
  preview: Preview
  /** O que mostrar quando a original não tem texto (só anexo). */
  empty?: Preview
  onJump: () => void
}): React.JSX.Element {
  return (
    <div className="flex items-center gap-1.5 pl-4 text-ds-sm text-muted">
      <span className="h-2.5 w-5 shrink-0 rounded-tl-md border-l-2 border-t-2 border-[var(--interactive-muted)]" />
      {authorName != null ? (
        <button
          type="button"
          onClick={onJump}
          className="flex min-w-0 cursor-pointer items-center gap-1.5 text-left transition-colors hover:text-normal"
        >
          <Avatar
            userId={authorId}
            name={authorName}
            avatarUrl={authorAvatarUrl}
            size={16}
            className="shrink-0 rounded-full"
          />
          <span
            style={authorPaint && { color: authorPaint.color }}
            className={`shrink-0 font-semibold ${authorPaint ? '' : 'text-secondary'}`}
          >
            <StyledName name={`@${authorName}`} style={null} rolePaint={authorPaint} />
          </span>
          <PreviewText preview={preview.text ? preview : empty} className="text-muted" />
        </button>
      ) : (
        <span className="italic text-faint">Mensagem original foi excluída</span>
      )}
    </div>
  )
}

export default ReplyReference
