import { useState } from 'react'
import Button from '../../../../shared/ui/Button'
import { ArrowLeftIcon, ChevronRightIcon } from '../../../../shared/ui/icons'
import SectionHeader from '../../../../shared/ui/SectionHeader'
import type { PluginSourceCode } from '../../lib/ai/source'
import DevDocsLink from '../../../bots/components/DevDocsLink'
import { pluginIcon } from '../../lib/pluginIcon'
import { PLUGIN_TEMPLATES } from '../../lib/templates/templates'
import { EMPTY_SOURCE, usePluginEditorStore } from '../../store/pluginEditorStore'
import CreateWithAi from './CreateWithAi'

const edit = ({ html, name, description, icon, permissions }: PluginSourceCode): void =>
  usePluginEditorStore.getState().openNew({ html, name, description, icon, permissions })

function Templates(): React.JSX.Element {
  return (
    <section className="flex flex-col gap-3">
      <SectionHeader as="h2">Começar de um modelo</SectionHeader>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {PLUGIN_TEMPLATES.map((t) => {
          const Icon = pluginIcon(t.icon)
          return (
            <li key={t.id}>
              <button
                type="button"
                onClick={() => edit(t)}
                className="focus-ring flex h-full w-full cursor-pointer items-center gap-3 rounded-lg border border-subtle bg-surface p-3 text-left transition-colors hover:border-normal hover:bg-fg/5 sm:flex-col sm:items-start"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-brand/15 text-brand">
                  <Icon size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-ds-sm font-semibold text-strong">{t.name}</span>
                  <span className="block text-ds-xs text-secondary">{t.description}</span>
                </span>
                <ChevronRightIcon size={16} className="shrink-0 text-muted sm:hidden" />
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** Os três jeitos de começar: com IA, de um modelo ou colando o próprio código. */
export default function CreatePlugin({ onCancel }: { onCancel?: () => void }): React.JSX.Element {
  const [request, setRequest] = useState('')
  return (
    <div className="flex flex-col gap-8">
      {onCancel && (
        <Button variant="ghost" size="sm" icon={ArrowLeftIcon} className="self-start" onClick={onCancel}>
          Voltar
        </Button>
      )}
      <CreateWithAi request={request} onRequest={setRequest} onSource={edit} />
      <Templates />
      <section className="flex flex-col items-start gap-2">
        <SectionHeader as="h2">Escrever o código</SectionHeader>
        <p className="text-ds-sm text-secondary">Já tem uma página HTML pronta? Abra o editor vazio e cole.</p>
        <Button variant="secondary" onClick={() => edit(EMPTY_SOURCE)}>
          Abrir o editor vazio
        </Button>
        <DevDocsLink page="plugins">Ver o que um plugin pode fazer</DevDocsLink>
      </section>
    </div>
  )
}
