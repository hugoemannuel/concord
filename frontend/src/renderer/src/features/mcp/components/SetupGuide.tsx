import { useCallback, useId, useState } from 'react'
import { TabBar } from '../../../shared/ui/TabBar'
import { setupGuides, type GuideStep } from '../lib/setupGuides'
import CopyBlock from './CopyBlock'

function Step({ step }: { step: GuideStep }): React.JSX.Element {
  return (
    <li className="break-words pl-1 text-ds-sm leading-relaxed text-normal">
      {step.text}
      {step.link && (
        <>
          {' '}
          <a
            href={step.link}
            target="_blank"
            rel="noopener noreferrer"
            className="focus-ring break-all rounded font-medium text-link hover:underline"
          >
            {step.link.replace('https://', '')}
          </a>
        </>
      )}
      {step.code && <CopyBlock text={step.code} />}
    </li>
  )
}

/** Passo a passo para ligar a Salinha em cada programa, uma aba para cada. */
export default function SetupGuide({ mcpUrl }: { mcpUrl: string }): React.JSX.Element {
  const guides = setupGuides(mcpUrl)
  const [active, setActive] = useState(guides[0].id)
  const base = useId()
  const tabId = useCallback((id: string) => `${base}-${id}`, [base])
  const panelId = `${base}-painel`
  const guide = guides.find((g) => g.id === active) ?? guides[0]
  return (
    <div className="min-w-0">
      <TabBar
        tabs={guides}
        active={guide.id}
        onSelect={setActive}
        panelId={panelId}
        tabId={tabId}
        label="Programas"
      />
      <div
        id={panelId}
        role="tabpanel"
        aria-labelledby={tabId(guide.id)}
        tabIndex={0}
        className="focus-ring rounded pt-4"
      >
        <ol className="flex list-decimal flex-col gap-3 pl-5 marker:text-muted">
          {guide.steps.map((step) => (
            <Step key={step.text} step={step} />
          ))}
        </ol>
      </div>
    </div>
  )
}
