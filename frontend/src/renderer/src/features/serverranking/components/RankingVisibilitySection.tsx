import { useEffect, useState } from 'react'
import ServerIcon from '../../../shared/ui/ServerIcon'
import Switch from '../../../shared/ui/Switch'
import { EyeOffIcon } from '../../../shared/ui/icons'
import { showToast } from '../../../shared/store/toastStore'
import { formatXp } from '../../ranking/lib/ranking'
import { HIDDEN_SERVER_NAME } from '../../ranking/lib/serverRanking'
import LevelChip from '../../ranking/components/LevelChip'
import { useServerLevel } from '../../serverlevel/hooks/useServerLevel'
import { useServerStore } from '../../servers/store/serverStore'
import { fetchRankingVisibility, setRankingVisibility } from '../api/rankingVisibility'
import { saveVisibility } from '../lib/rankingVisibility'

const SWITCH_LABEL = 'Mostrar nome e ícone no rank global'

interface ViewProps {
  /** null enquanto carrega. */
  show: boolean | null
  saving: boolean
  serverName: string
  iconUrl: string | null
  level: number
  xp: number
  onChange: (show: boolean) => void
}

function Preview({ show, serverName, iconUrl, level, xp }: Omit<ViewProps, 'saving' | 'onChange'>): React.JSX.Element {
  const hidden = show === false
  return (
    <div className="flex flex-col gap-2">
      <p className="text-ds-xs font-semibold text-muted">Como quem não é membro vê no rank</p>
      <div className="flex items-center gap-3 rounded-lg border border-subtle bg-surface px-3 py-2">
        {hidden ? (
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-muted">
            <EyeOffIcon className="size-5" />
          </span>
        ) : (
          <ServerIcon name={serverName} iconUrl={iconUrl} size="lg" shape="xl" />
        )}
        <span className={`min-w-0 flex-1 truncate text-ds-sm font-semibold ${hidden ? 'italic text-secondary' : 'text-strong'}`}>
          {hidden ? HIDDEN_SERVER_NAME : serverName}
        </span>
        <span className="hidden shrink-0 text-ds-xs text-muted sm:inline">{formatXp(xp)}</span>
        <LevelChip level={level} />
      </div>
    </div>
  )
}

/** A opção e a prévia (sem dados: recebe tudo por props). */
export function RankingVisibilityView(props: ViewProps): React.JSX.Element {
  const { show, saving, onChange } = props
  return (
    <div className="flex max-w-xl flex-col gap-4">
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h3 className="text-ds-md font-semibold text-strong">{SWITCH_LABEL}</h3>
          <p className="text-ds-sm text-secondary">
            O servidor sempre entra no rank pelo nível. Com esta opção desligada, quem não é membro vê o servidor como{' '}
            <strong className="text-normal">{HIDDEN_SERVER_NAME}</strong>, sem nome nem ícone. Os membros continuam vendo normal.
          </p>
        </div>
        <Switch checked={show ?? true} label={SWITCH_LABEL} disabled={show === null || saving} onChange={onChange} />
      </div>
      <Preview {...props} />
    </div>
  )
}

/** Seção "Rank global" das configurações do servidor (Gerenciar servidor). */
function RankingVisibilitySection(): React.JSX.Element {
  const server = useServerStore((s) => s.currentServer)
  const progress = useServerLevel(server?.id)
  const [show, setShow] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)
  const serverId = server?.id

  useEffect(() => {
    if (!serverId) return
    let alive = true
    fetchRankingVisibility(serverId)
      .then((v) => alive && setShow(v.show))
      .catch((err) => console.error('[rankingVisibility] load error:', err))
    return () => {
      alive = false
    }
  }, [serverId])

  if (!server) return <p className="text-ds-sm text-muted">Abra um servidor primeiro.</p>

  const change = async (next: boolean): Promise<void> => {
    const before = show ?? true
    setShow(next)
    setSaving(true)
    setShow(await saveVisibility(before, next, (v) => setRankingVisibility(server.id, v), showToast.error))
    setSaving(false)
  }

  return (
    <RankingVisibilityView
      show={show}
      saving={saving}
      serverName={server.name}
      iconUrl={server.icon_url ?? null}
      level={progress?.level ?? 1}
      xp={progress?.xp ?? 0}
      onChange={(v) => void change(v)}
    />
  )
}

export default RankingVisibilitySection
