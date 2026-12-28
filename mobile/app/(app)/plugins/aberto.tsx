import { useRouter } from 'expo-router'
import { useCallback } from 'react'
import { OpenPluginScreen } from '../../../src/features/plugins/components/OpenPluginScreen'

/** O plugin que a pessoa acabou de abrir num canal. O qual fica na memória (openPluginStore), não no endereço. */
export default function OpenPluginRoute() {
  const router = useRouter()
  const back = useCallback(() => (router.canGoBack() ? router.back() : router.replace('/')), [router])
  return <OpenPluginScreen onBack={back} />
}
