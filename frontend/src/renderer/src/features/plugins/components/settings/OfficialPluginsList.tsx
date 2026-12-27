import { useId } from 'react'
import { ChevronDownIcon } from '../../../../shared/ui/icons'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import { OFFICIAL_PLUGINS, type OfficialPlugin } from '../../lib/officialPlugins'
import { useOfficialPluginStore } from '../../store/officialPluginStore'

/** Um plugin da Salinha: o cartão abre e mostra o conteúdo dele aqui mesmo. */
function OfficialCard({ plugin }: { plugin: OfficialPlugin }): React.JSX.Element {
  const open = useOfficialPluginStore((s) => s.openId === plugin.id)
  const toggle = useOfficialPluginStore((s) => s.toggle)
  const contentId = useId()
  const { icon: Icon, Content } = plugin
  return (
    <li className="overflow-hidden rounded-lg border border-subtle bg-surface">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => toggle(plugin.id)}
        className="focus-ring-inset flex min-h-14 w-full cursor-pointer items-center gap-3 p-3 text-left hover:bg-fg/5"
      >
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand/15 text-brand">
          <Icon size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-ds-sm font-semibold text-strong">{plugin.name}</span>
          <span className="block text-ds-xs text-secondary">{plugin.description}</span>
        </span>
        <ChevronDownIcon size={16} className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      <div id={contentId} hidden={!open} className="border-t border-subtle p-4">
        {open && <Content />}
      </div>
    </li>
  )
}

/** Os plugins feitos pela Salinha (lib/officialPlugins). Sem nenhum, a seção não aparece. */
export default function OfficialPluginsList({
  plugins = OFFICIAL_PLUGINS
}: {
  plugins?: OfficialPlugin[]
}): React.JSX.Element | null {
  if (plugins.length === 0) return null
  return (
    <section className="flex flex-col gap-2">
      <SectionHeader as="h2">Feitos pela Salinha</SectionHeader>
      <ul className="flex flex-col gap-2">
        {plugins.map((p) => (
          <OfficialCard key={p.id} plugin={p} />
        ))}
      </ul>
    </section>
  )
}
