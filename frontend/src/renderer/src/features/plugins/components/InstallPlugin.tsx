import { useCallback, useEffect, useState } from 'react'
import Button from '../../../shared/ui/Button'
import SectionHeader from '../../../shared/ui/SectionHeader'
import ServerIcon from '../../../shared/ui/ServerIcon'
import { PersonListSkeleton } from '../../../shared/ui/skeleton/layouts'
import { fetchInstallTargets, type InstallTarget, type Plugin } from '../api/plugins'
import { useAction } from '../hooks/useAction'
import { TOUCH_BUTTONS } from '../lib/touchButtons'
import { usePluginsStore } from '../store/pluginsStore'
import PermissionList from './PermissionList'
import { UnverifiedNotice } from './UnverifiedBadge'

function TargetRow({
  plugin,
  target,
  onInstalled
}: {
  plugin: Plugin
  target: InstallTarget
  onInstalled: () => void
}): React.JSX.Element {
  const { busy, run } = useAction()
  return (
    <li className="flex min-h-12 items-center gap-3">
      <ServerIcon name={target.name} iconUrl={target.icon_url} />
      <span className="min-w-0 flex-1 truncate text-ds-sm text-strong">{target.name}</span>
      <Button
        size="sm"
        variant={target.installed ? 'ghost' : 'primary'}
        disabled={target.installed}
        loading={busy}
        onClick={() =>
          run(async () => {
            await usePluginsStore.getState().install(target.id, plugin.id)
            onInstalled()
          })
        }
      >
        {target.installed ? 'Instalado' : 'Instalar'}
      </Button>
    </li>
  )
}

/** Os servidores em que dá para instalar; null = ainda carregando. */
export function TargetsView({
  plugin,
  targets,
  failed,
  onReload
}: {
  plugin: Plugin
  targets: InstallTarget[] | null
  failed: boolean
  onReload: () => void
}): React.JSX.Element {
  if (failed) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-ds-sm text-muted">Não foi possível carregar os seus servidores.</p>
        <Button size="sm" variant="ghost" onClick={onReload}>
          Tentar de novo
        </Button>
      </div>
    )
  }
  if (!targets) return <PersonListSkeleton count={2} />
  if (targets.length === 0) {
    return (
      <p className="text-ds-sm text-muted">
        Você não gerencia nenhum servidor. Mande o link deste plugin para quem gerencia.
      </p>
    )
  }
  return (
    <ul className="flex flex-col gap-1">
      {targets.map((t) => (
        <TargetRow key={t.id} plugin={plugin} target={t} onInstalled={onReload} />
      ))}
    </ul>
  )
}

function Targets({ plugin }: { plugin: Plugin }): React.JSX.Element {
  const [targets, setTargets] = useState<InstallTarget[] | null>(null)
  const [failed, setFailed] = useState(false)
  const load = useCallback((): void => {
    setFailed(false)
    fetchInstallTargets(plugin.id).then(setTargets, () => setFailed(true))
  }, [plugin.id])
  useEffect(load, [load])
  return <TargetsView plugin={plugin} targets={targets} failed={failed} onReload={load} />
}

/** O que o plugin pede e em quais servidores a pessoa pode instalar. */
export default function InstallPlugin({ plugin }: { plugin: Plugin }): React.JSX.Element {
  return (
    <div className={`flex flex-col gap-5 ${TOUCH_BUTTONS}`}>
      <UnverifiedNotice plugin={plugin} />
      <section className="flex flex-col gap-3">
        <SectionHeader as="h3">O que ele vai poder fazer</SectionHeader>
        <PermissionList permissions={plugin.permissions} />
      </section>
      <section className="flex flex-col gap-2">
        <SectionHeader as="h3">Instalar em</SectionHeader>
        <Targets plugin={plugin} />
        <p className="text-ds-xs text-muted">
          Instalar só deixa o plugin disponível. Cada membro decide se liga, pelo quebra-cabeça na barra do canal.
        </p>
      </section>
    </div>
  )
}
