import { API_BASE_URL, IS_WEB } from '../../../shared/lib/config'
import { DOWNLOAD_URL, INVITE_WEB_ORIGIN } from '../../servers/lib/inviteLink'

// Endereços que a pessoa, o código dela ou a IA vão usar.

/** A documentação para quem programa e para IA (site/dev). */
export const DEV_DOCS_URL = `${DOWNLOAD_URL}/dev`
export const LLMS_URL = `${DEV_DOCS_URL}/llms-full.txt`
export const SDK_URL = `${DEV_DOCS_URL}/salinha.js`

/** De onde este app fala com a Salinha (o servidor próprio tem o dele). */
export const apiOrigin = (): string => new URL(API_BASE_URL).origin

/** Onde os links para gente abrem: a própria página ou o app web da Salinha. */
export const appWebOrigin = (): string => (IS_WEB ? location.origin : INVITE_WEB_ORIGIN)
