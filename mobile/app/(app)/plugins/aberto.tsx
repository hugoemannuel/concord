import { OpenPluginScreen } from '../../../src/features/plugins/components/OpenPluginScreen'
import { useGoBack } from '../../../src/shared/hooks/useGoBack'

/** O plugin que a pessoa acabou de abrir num canal. O qual fica na memória (openPluginStore), não no endereço. */
export default function OpenPluginRoute() {
  return <OpenPluginScreen onBack={useGoBack()} />
}
