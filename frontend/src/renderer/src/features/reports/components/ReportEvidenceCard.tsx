import { overlayNoteMusic } from '../../memberProfiles/lib/memberProfile'
import NoteMusicPlayer from '../../noteMusic/components/NoteMusicPlayer'
import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import Button from '../../../shared/ui/Button'
import { CheckIcon, CopyIcon, FlagIcon, TrashIcon } from '../../../shared/ui/icons'
import type {
  MessageSnapshot,
  ProfileSnapshot,
  ReportItem
} from '../api/reports'
import { categoryLabel, isSensitiveCategory, REPORT_MAX_DETAILS, reportBadge } from '../lib/reportMeta'
import SensitiveImage from './SensitiveImage'
import ServerEvidence from './ServerEvidence'

function SafeLinksList({ links }: { links?: string[] }): React.JSX.Element | null {
  if (!links?.length) return null
  const copyLink = async (link: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(link)
      showToast.success('Link copiado.')
    } catch {
      showToast.error('Não foi possível copiar o link.')
    }
  }
  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-ds-xs font-medium text-muted">Links capturados (não clicáveis):</p>
      {links.map((link, idx) => (
        <div
          key={`${link}-${idx}`}
          className="flex flex-wrap items-center justify-between gap-2 rounded border border-subtle bg-input px-2.5 py-1.5"
        >
          <code className="min-w-0 flex-1 break-all text-ds-xs text-normal">{link}</code>
          <Button size="sm" variant="ghost" icon={CopyIcon} onClick={() => void copyLink(link)}>
            Copiar link
          </Button>
        </div>
      ))}
    </div>
  )
}

function MessageEvidence({
  msg,
  sensitive
}: {
  msg: MessageSnapshot
  sensitive: boolean
}): React.JSX.Element {
  const channelTag = msg.channel_name ? `#${msg.channel_name}` : 'DM ou grupo'
  return (
    <div className="flex flex-col gap-2 rounded-md border border-subtle bg-input p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-ds-xs text-muted">
        <span className="font-semibold text-strong">
          {msg.author_name || msg.author_username || 'Usuário'}
        </span>
        <span>{channelTag}</span>
      </div>
      {msg.content && <p className="break-words text-ds-sm text-normal">{msg.content}</p>}
      {msg.sticker_name && (
        <p className="text-ds-xs text-muted">Figurinha: :{msg.sticker_name}:</p>
      )}
      {msg.poll_question && (
        <p className="text-ds-xs text-muted">Enquete: {msg.poll_question}</p>
      )}
      {msg.attachments && msg.attachments.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 text-ds-xs text-muted">
          {msg.attachments.map((att) => (
            <li key={att.id} className="rounded bg-fg/10 px-2 py-0.5">
              {att.filename} ({att.kind})
            </li>
          ))}
        </ul>
      )}
      <SensitiveImage url={msg.gif_url} label="GIF da mensagem denunciada" sensitive={sensitive} />
    </div>
  )
}

/** A música da nota no retrato: a do servidor, quando a nota de lá é própria. */
function EvidenceMusic({ profile }: { profile: ProfileSnapshot }): React.JSX.Element | null {
  const music = overlayNoteMusic(profile.note_music, profile.server_profile ?? {})
  return music && <NoteMusicPlayer music={music} />
}

function ProfileEvidence({
  profile,
  sensitive
}: {
  profile: ProfileSnapshot
  sensitive: boolean
}): React.JSX.Element {
  const sp = profile.server_profile
  const avatar = sp?.avatar_url ?? profile.avatar_url
  const banner = sp?.banner_url ?? profile.banner_url
  const bio = sp?.bio ?? profile.bio
  const statusText = sp?.status_text ?? profile.status_text
  const allLinks = [...(profile.links ?? []), ...(sp?.links ?? [])]

  return (
    <div className="flex flex-col gap-2.5 rounded-md border border-subtle bg-input p-3">
      <div className="flex flex-wrap items-center gap-2 text-ds-xs">
        <span className="font-semibold text-strong">{sp?.nickname || profile.display_name}</span>
        <span className="text-muted">@{profile.username}</span>
      </div>
      {statusText && <p className="break-words text-ds-xs text-muted">Nota: {statusText}</p>}
      <EvidenceMusic profile={profile} />
      {profile.typing_text && (
        <p className="break-words text-ds-xs text-muted">Quando digita: {profile.typing_text}</p>
      )}
      {bio && <p className="break-words text-ds-sm text-normal">{bio}</p>}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <SensitiveImage url={avatar} label="Avatar denunciado" sensitive={sensitive} />
        <SensitiveImage url={banner} label="Banner denunciado" sensitive={sensitive} />
      </div>
      <SafeLinksList links={allLinks} />
    </div>
  )
}

/** O retrato do que foi denunciado, conforme o alvo. */
function Evidence({ report }: { report: ReportItem }): React.JSX.Element {
  const { message, profile, server } = report.evidence_snapshot
  const sensitive = isSensitiveCategory(report.category)
  return (
    <>
      {message && <MessageEvidence msg={message} sensitive={sensitive} />}
      {profile && <ProfileEvidence profile={profile} sensitive={sensitive} />}
      {server && <ServerEvidence server={server} sensitive={sensitive} exists={Boolean(report.server_id)} />}
    </>
  )
}

function ResolveControls({
  busy,
  resolveLabel,
  onResolve
}: {
  busy: boolean
  resolveLabel: string
  onResolve: (action: 'resolved' | 'dismissed', note: string) => Promise<void>
}): React.JSX.Element {
  const [note, setNote] = useState('')
  return (
    <div className="flex flex-col gap-2 border-t border-subtle pt-3">
      <input
        type="text"
        maxLength={REPORT_MAX_DETAILS}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Nota da resolução (opcional)"
        aria-label="Nota da resolução (opcional)"
        className="focus-ring w-full rounded-md border border-subtle bg-input px-3 py-1.5 text-ds-sm text-strong placeholder:text-faint"
      />
      <div className="flex flex-wrap justify-end gap-2">
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => void onResolve('dismissed', note)}>
          Arquivar
        </Button>
        <Button
          size="sm"
          variant="success"
          icon={CheckIcon}
          loading={busy}
          onClick={() => void onResolve('resolved', note)}
        >
          {resolveLabel}
        </Button>
      </div>
    </div>
  )
}

export interface ReportEvidenceCardProps {
  report: ReportItem
  busy?: boolean
  onResolve: (action: 'resolved' | 'dismissed', note: string) => Promise<void>
  onJumpToMessage?: () => void
  onDeleteMessage?: () => void
  resolveLabel?: string
  /** Ações a mais, entre a evidência e a resolução (a moderação da Salinha). */
  children?: React.ReactNode
}

function ReportEvidenceCard({
  report,
  busy = false,
  onResolve,
  onJumpToMessage,
  onDeleteMessage,
  resolveLabel = 'Resolver',
  children
}: ReportEvidenceCardProps): React.JSX.Element {
  const st = reportBadge(report)
  const when = new Date(report.created_at).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short'
  })

  return (
    <article className="flex flex-col gap-3 rounded-lg border border-subtle bg-surface p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <FlagIcon className="h-4 w-4 shrink-0 text-danger" />
          <div className="min-w-0">
            <p className="text-ds-sm font-semibold text-strong">{categoryLabel(report.category)}</p>
            <p className="text-ds-xs text-muted">
              Por {report.reporter_name || report.reporter_username || 'Usuário'} · {when}
              {report.server_name ? ` · ${report.server_name}` : ''}
            </p>
          </div>
        </div>
        <span className={`rounded-full px-2 py-0.5 text-ds-xs font-semibold ${st.badge}`}>
          {st.label}
        </span>
      </div>

      {report.details && (
        <p className="break-words rounded bg-fg/5 px-3 py-2 text-ds-xs text-normal">
          {report.details}
        </p>
      )}

      <Evidence report={report} />

      {(onJumpToMessage || onDeleteMessage) && (
        <div className="flex flex-wrap gap-2">
          {onJumpToMessage && (
            <Button size="sm" variant="secondary" onClick={onJumpToMessage}>
              Ir para mensagem
            </Button>
          )}
          {onDeleteMessage && (
            <Button size="sm" variant="danger" icon={TrashIcon} disabled={busy} onClick={onDeleteMessage}>
              Excluir mensagem
            </Button>
          )}
        </div>
      )}

      {children}

      {report.status === 'open' ? (
        <ResolveControls busy={busy} resolveLabel={resolveLabel} onResolve={onResolve} />
      ) : (
        report.resolution_note && (
          <p className="border-t border-subtle pt-2 text-ds-xs text-muted">
            Nota: {report.resolution_note}
            {report.resolver_name ? ` (${report.resolver_name})` : ''}
          </p>
        )
      )}
    </article>
  )
}

export default ReportEvidenceCard
