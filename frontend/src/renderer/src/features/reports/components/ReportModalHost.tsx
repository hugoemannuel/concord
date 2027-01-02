import { lazy } from 'react'
import { LazyMount } from '../../../shared/ui/LazyView'
import { useReportModalStore } from '../store/reportModalStore'

const ReportModal = lazy(() => import('./ReportModal'))

/** Carrega o modal de denúncia sob demanda ao abrir. */
function ReportModalHost(): React.JSX.Element {
  const open = useReportModalStore((s) => Boolean(s.target))
  return (
    <LazyMount when={open}>
      <ReportModal />
    </LazyMount>
  )
}

export default ReportModalHost
