import SafeLink from '../../chat/components/markdown/SafeLink'
import { hostLabel, labelTrust } from '../../chat/lib/markdown/linkLabel'
import { MessageTime } from '../../chat/components/MessageTime'
import type { EmbedView } from '../lib/embedView'
import type { EmbedField } from '../lib/types'
import EmbedImage from './EmbedImage'
import EmbedText from './EmbedText'

const LINK = 'text-link hover:underline focus-ring rounded'

/** Título ou autor: link quando o embed trouxe um endereço válido e o texto não finge ser outro. */
function MaybeLink({ href, text }: { href: string | null; text: string }): React.JSX.Element {
  const trust = href ? labelTrust(text, href) : 'fake'
  if (!href || trust === 'fake') return <>{text}</>
  return (
    <SafeLink href={href} className={LINK}>
      {text}
      {trust === 'show-host' && hostLabel(href)}
    </SafeLink>
  )
}

function SmallIcon({ src }: { src: string | null }): React.JSX.Element | null {
  if (!src) return null
  return <img src={src} alt="" loading="lazy" className="size-5 shrink-0 rounded-full object-cover" />
}

function EmbedAuthor({ author }: { author: EmbedView['author'] }): React.JSX.Element | null {
  if (!author) return null
  return (
    <div className="flex min-w-0 items-center gap-2 text-ds-sm font-semibold text-strong">
      <SmallIcon src={author.iconUrl} />
      <span className="min-w-0 break-words">
        <MaybeLink href={author.href} text={author.name} />
      </span>
    </div>
  )
}

/** Colunas pela largura do cartão, não da janela: ao lado de um tópico ele é estreito. */
const COLUMNS: Record<number, string> = {
  1: '',
  2: '@xs:grid-cols-2',
  3: '@xs:grid-cols-3'
}

function FieldRow({ row }: { row: EmbedField[] }): React.JSX.Element {
  return (
    <div className={`grid grid-cols-1 gap-2 ${COLUMNS[row.length]}`}>
      {row.map((field, i) => (
        <div key={i} className="min-w-0">
          <EmbedText text={field.name} className="font-semibold text-strong" />
          <EmbedText text={field.value} />
        </div>
      ))}
    </div>
  )
}

function EmbedFooter({ view }: { view: EmbedView }): React.JSX.Element | null {
  const { footer, timestamp } = view
  if (!footer && !timestamp) return null
  return (
    <footer className="flex min-w-0 items-center gap-2 text-ds-xs text-muted">
      <SmallIcon src={footer?.iconUrl ?? null} />
      <span className="min-w-0 break-words">
        {footer?.text}
        {footer && timestamp && <span aria-hidden="true"> · </span>}
        {timestamp && <MessageTime iso={timestamp} />}
      </span>
    </footer>
  )
}

/** Cartão de um embed, com todas as partes do Discord. A cor vai na faixa da esquerda. */
export default function EmbedCard({ view }: { view: EmbedView }): React.JSX.Element {
  const name = view.title || view.author?.name || 'do cartão'
  return (
    <article
      style={view.color ? { borderLeftColor: view.color } : undefined}
      className="@container mt-1 flex w-full min-w-0 max-w-[32rem] flex-col gap-3 rounded border-l-4 border-strong bg-secondary p-3"
    >
      <div className="flex min-w-0 gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <EmbedAuthor author={view.author} />
          {view.title && (
            <p className="break-words text-ds-md font-semibold text-strong">
              <MaybeLink href={view.href} text={view.title} />
            </p>
          )}
          {view.description && <EmbedText text={view.description} />}
          {view.rows.map((row, i) => (
            <FieldRow key={i} row={row} />
          ))}
        </div>
        {view.thumbnail && (
          <EmbedImage
            image={view.thumbnail}
            label={`miniatura ${name}`}
            className="size-16 rounded object-cover @xs:size-20"
          />
        )}
      </div>
      {view.image && (
        <EmbedImage
          image={view.image}
          label={`imagem ${name}`}
          className="h-auto max-h-[25rem] w-auto max-w-full rounded-lg object-contain"
        />
      )}
      <EmbedFooter view={view} />
    </article>
  )
}
