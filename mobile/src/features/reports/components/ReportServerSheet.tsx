import { useState } from 'react'
import type { ServerReportTarget } from '../lib/reportMeta'
import { ReportSheet } from './ReportSheet'

interface ReportServerSheetProps {
  server: { id: string; name: string; icon_url?: string }
  onClose: () => void
}

/** Denunciar o servidor por conduta, pelo menu dele. O alvo é fixo: um objeto novo a cada desenho recomeçaria o formulário. */
export function ReportServerSheet({ server, onClose }: ReportServerSheetProps) {
  const [target] = useState<ServerReportTarget>(() => ({
    kind: 'server',
    focus: 'conduct',
    serverId: server.id,
    name: server.name,
    iconUrl: server.icon_url
  }))
  return <ReportSheet target={target} onClose={onClose} />
}
