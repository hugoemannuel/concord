import { fetchRenderOverview, type RenderOverview } from '../../api/apm'
import { useApmData } from '../../hooks/useApmData'
import { useReturnFocus } from '../../hooks/useReturnFocus'
import { windowQuery } from '../../lib/apmUrl'
import type { ApmViewProps } from '../../lib/viewProps'
import { DataBlock } from '../shared/DataBlock'
import { EmptyPeriod } from '../shared/EmptyPeriod'
import { Section } from '../shared/Section'
import { RenderCharts } from './RenderCharts'
import { RenderTiles } from './RenderTiles'
import { ScreenDetailView } from './ScreenDetailView'
import { ScreensTable } from './ScreensTable'
import { VersionsTable } from './VersionsTable'

/** "O app está travando para quem?" */
export function ScreensView({
  url,
  version,
  onRetry,
  onFilter,
  onOpen
}: ApmViewProps): React.JSX.Element {
  const list = useApmData(fetchRenderOverview, url.item ? null : windowQuery(url), version)
  useReturnFocus(url.item, list.data !== null)
  if (url.item)
    return (
      <ScreenDetailView
        key={url.item}
        url={url}
        version={version}
        onRetry={onRetry}
        onOpen={onOpen}
      />
    )
  return (
    <DataBlock state={list} what="as telas" onRetry={onRetry} tall>
      {(data) =>
        data.current.renders === 0 ? (
          <EmptyPeriod view="telas" />
        ) : (
          <ScreensBody
            data={data}
            sort={url.sort}
            onSort={(sort) => onFilter({ sort })}
            onOpen={(s) => onOpen('telas', s)}
          />
        )
      }
    </DataBlock>
  )
}

export function ScreensBody({
  data,
  sort,
  onSort,
  onOpen
}: {
  data: RenderOverview
  sort: string
  onSort: (sort: string) => void
  onOpen: (screen: string) => void
}): React.JSX.Element {
  return (
    <>
      <RenderTiles current={data.current} previous={data.previous} />
      <Section title="Telas do app" note="Medido nos aparelhos das pessoas, sem dizer de quem.">
        <ScreensTable rows={data.screens} sort={sort} onSort={onSort} onOpen={onOpen} />
      </Section>
      <Section
        title="Por aparelho e versão"
        note="Somado por hora: um trecho curto mostra a hora inteira."
      >
        <VersionsTable rows={data.versions} />
      </Section>
      <Section title="Ao longo do período">
        <RenderCharts timeline={data.timeline} from={data.from} to={data.to} />
      </Section>
    </>
  )
}
