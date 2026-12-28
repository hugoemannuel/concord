import { useLocalSearchParams } from 'expo-router'
import { apmDetail } from '../../../../src/features/apm/components/ApmItem'
import { rangeIn } from '../../../../src/features/apm/lib/apmUrl'
import { TeamPage } from '../../../../src/features/team/components/TeamPage'

export default function ApmItemRoute() {
  const { ver, item, periodo } = useLocalSearchParams<{ ver: string; item: string; periodo?: string }>()
  const { title, Component } = apmDetail(ver)
  return (
    <TeamPage title={title}>
      <Component item={item} range={rangeIn(periodo)} />
    </TeamPage>
  )
}
