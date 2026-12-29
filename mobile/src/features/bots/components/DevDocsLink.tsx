import { TextLink } from '../../../shared/ui/TextLink'
import { devPageUrl, type DevPage } from '../lib/devLinks'
import { openLink } from '../lib/openLink'

/** Link para uma página da documentação, no navegador. */
export function DevDocsLink({ page, title }: { page: DevPage; title: string }) {
  return <TextLink title={title} onPress={() => openLink(devPageUrl(page))} />
}
