import { routeSystemPath } from '../src/features/links/lib/systemPath'

// Todo link que o Android entrega ao app (App Links e salinha://) passa por aqui antes de virar tela.
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  return routeSystemPath(path, { initial })
}
