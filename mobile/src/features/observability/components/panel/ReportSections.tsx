import type { ReactElement, ReactNode } from 'react'
import { Section } from '../../../team/components/kit/Blocks'
import { ListPane } from '../../../team/components/kit/ListPane'
import { LoadPane, Notice } from '../../../team/components/kit/LoadPane'
import type { Loaded } from '../../hooks/liveReportContext'

export interface ReportSection {
  title: string
  hint?: string
  /** O que dizer quando não há nada nela. */
  empty: string
  items: { key: string; node: ReactElement }[]
}

interface Row {
  key: string
  node: ReactElement
}

/** Título, cada item e o aviso de vazio viram linhas de uma lista só. */
const rowsOf = (section: ReportSection): Row[] => [
  { key: `titulo:${section.title}`, node: <Section title={section.title} hint={section.hint} /> },
  ...(section.items.length === 0 ? [{ key: `vazio:${section.title}`, node: <Notice>{section.empty}</Notice> }] : []),
  ...section.items.map((item) => ({ key: `${section.title}:${item.key}`, node: item.node }))
]

interface ReportSectionsProps<T> {
  loaded: Loaded<T>
  failedText: string
  forbidden: string
  /** Antes das seções; rola junto. */
  intro?: (data: T) => ReactNode
  sections: (data: T) => ReportSection[]
}

/** Um relatório comprido em seções de cartões: só o que está à vista é montado. */
export function ReportSections<T>({ loaded: { state, busy, reload }, failedText, forbidden, intro, sections }: ReportSectionsProps<T>) {
  const ready = state.status === 'ready' ? state.data : null
  return (
    <ListPane
      items={ready === null ? [] : sections(ready).flatMap(rowsOf)}
      keyOf={(row) => row.key}
      renderItem={(row) => row.node}
      header={ready === null ? null : intro?.(ready)}
      empty={
        <LoadPane state={state} onRetry={reload} failedText={failedText} forbidden={forbidden}>
          {() => null}
        </LoadPane>
      }
      busy={busy}
      onReload={reload}
    />
  )
}
