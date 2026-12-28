import { runCreateServer, runJoinServer, type ServerFlowDeps } from './serverFlows'

const icon = { uri: 'file:///a.png', name: 'a.png', mimeType: 'image/png' }

function makeDeps(over: Partial<ServerFlowDeps> = {}): ServerFlowDeps {
  return {
    addServer: jest.fn().mockResolvedValue({ id: 's1', name: 'Brothers' }),
    setServerIcon: jest.fn().mockResolvedValue(undefined),
    joinServerByCode: jest.fn().mockResolvedValue({ id: 's2', name: 'Outro' }),
    fetchServers: jest.fn().mockResolvedValue(undefined),
    success: jest.fn(),
    error: jest.fn(),
    ...over
  }
}

describe('runCreateServer', () => {
  it('cria e avisa o sucesso', async () => {
    const deps = makeDeps()
    expect(await runCreateServer(deps, 'Brothers')).toBe('s1')
    expect(deps.success).toHaveBeenCalledWith('Servidor "Brothers" criado com sucesso!')
    expect(deps.setServerIcon).not.toHaveBeenCalled()
  })

  it('com ícone escolhido, envia depois de criar', async () => {
    const deps = makeDeps()
    expect(await runCreateServer(deps, 'Brothers', icon)).toBe('s1')
    expect(deps.setServerIcon).toHaveBeenCalledWith('s1', icon)
  })

  it('ícone que falha não desfaz o servidor, e o aviso do ícone fica na tela', async () => {
    const deps = makeDeps({ setServerIcon: jest.fn().mockRejectedValue('x') })
    expect(await runCreateServer(deps, 'Brothers', icon)).toBe('s1')
    expect(deps.error).toHaveBeenCalledWith('Servidor criado, mas o ícone não foi enviado.')
    expect(deps.success).not.toHaveBeenCalled()
  })

  it('falha ao criar devolve null e mostra a mensagem', async () => {
    const deps = makeDeps({ addServer: jest.fn().mockRejectedValue('x') })
    expect(await runCreateServer(deps, 'Brothers')).toBeNull()
    expect(deps.error).toHaveBeenCalledWith('Falha ao criar servidor.')
  })
})

describe('runJoinServer', () => {
  it('entra pelo link colado inteiro e recarrega a lista', async () => {
    const deps = makeDeps()
    expect(await runJoinServer(deps, 'https://app-salinha.bhrx.com.br/convite/K7P2QX9M')).toBe('s2')
    expect(deps.joinServerByCode).toHaveBeenCalledWith('K7P2QX9M')
    expect(deps.fetchServers).toHaveBeenCalled()
    expect(deps.success).toHaveBeenCalledWith('Você entrou em "Outro"!')
  })

  it('código inválido não chama a API', async () => {
    const deps = makeDeps()
    expect(await runJoinServer(deps, '   ')).toBeNull()
    expect(deps.joinServerByCode).not.toHaveBeenCalled()
    expect(deps.error).toHaveBeenCalledWith('Link ou código de convite inválido.')
  })

  it('erro da API vira aviso', async () => {
    const deps = makeDeps({ joinServerByCode: jest.fn().mockRejectedValue(new Error('expirado')) })
    expect(await runJoinServer(deps, 'K7P2QX9M')).toBeNull()
    expect(deps.error).toHaveBeenCalledWith('expirado')
  })
})
