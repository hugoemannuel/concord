import { useMemo } from 'react'
import { useServerSettingsAccess } from '../../servers/hooks/useServerSettingsAccess'
import { Perm } from '../../servers/lib/permissions'
import type { Viewer } from '../lib/matches'
import { withOpenServer } from '../lib/team'
import { useViewer } from './useViewer'

/** Quem vê, sabendo também se gerencia este servidor pelo cargo (e não só os que são dele). */
export function useManagingViewer(serverId: string | null): Viewer {
  const base = useViewer()
  const canManage = useServerSettingsAccess(serverId).can(Perm.MANAGE_SERVER)
  return useMemo(() => ({ ...base, manages: withOpenServer(base.manages, serverId ?? undefined, canManage) }), [base, canManage, serverId])
}
