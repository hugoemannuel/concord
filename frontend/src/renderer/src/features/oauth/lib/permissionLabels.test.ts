import { describe, expect, it } from 'vitest'
import { permissionsLabel } from './permissionLabels'

describe('permissionsLabel', () => {
  it('junta as permissões numa frase curta, na ordem de sempre', () => {
    expect(permissionsLabel(['mensagens.enviar', 'perfil.ler'])).toBe(
      'Ver perfil, mandar mensagens'
    )
    expect(permissionsLabel(['bots.gerenciar'])).toBe('Cuidar dos bots')
  })

  it('permissão que este app ainda não conhece não some', () => {
    expect(permissionsLabel(['perfil.ler', 'novidade.ler'])).toBe('Ver perfil, novidade.ler')
  })

  it('nenhuma', () => {
    expect(permissionsLabel([])).toBe('Nada')
  })
})
