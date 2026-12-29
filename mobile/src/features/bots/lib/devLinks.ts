// Cópia adaptada do desktop (frontend/src/renderer/src/features/bots/lib/devLinks.ts): no app a API é sempre um endereço completo.
import { API_BASE_URL } from '../../../shared/lib/config'
import { DOWNLOAD_URL } from '../../servers/lib/inviteLink'

// Endereços que a pessoa, o código dela ou a IA vão usar.

/** A documentação para quem programa e para IA (site/dev). */
export const DEV_DOCS_URL = `${DOWNLOAD_URL}/dev`
export const LLMS_URL = `${DEV_DOCS_URL}/llms-full.txt`
export const SDK_URL = `${DEV_DOCS_URL}/salinha.js`
export const NODE_URL = 'https://nodejs.org/pt'

/** As páginas da documentação que o app abre (scripts/dev-docs.test.mjs confere que existem). */
export type DevPage = 'webhooks' | 'plugins' | 'api'

export const devPageUrl = (page: DevPage): string => `${DEV_DOCS_URL}/${page}/`

/** De onde este app fala com a Salinha (o servidor próprio tem o dele). */
export const apiOrigin = (apiBase: string = API_BASE_URL): string => new URL(apiBase).origin
