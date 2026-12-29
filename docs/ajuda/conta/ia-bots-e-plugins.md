# IA, bots e plugins

Conecte uma IA à sua conta, crie bots e plugins com ou sem programação e instale ferramentas nos servidores.

## Onde ficam

Em **Configurações de usuário**, a barra lateral das configurações tem as seções **IA (MCP)**, **Plugins** e **Bots e API**. São três ferramentas diferentes:

- **IA (MCP)**: sua IA cria e configura servidores por fora do app, usando a sua conta.
- **Bots**: ajudantes que ficam dentro dos servidores.
- **Plugins**: painéis que abrem dentro dos canais.

No celular, toque na engrenagem: as três seções estão na mesma lista de **Configurações**.

## IA (MCP)

A Salinha oferece um servidor MCP para a sua IA (Claude, ChatGPT, Cursor etc.) criar e configurar servidores por você, com as mesmas permissões e limites da sua conta.

Em **Configurações de usuário → IA (MCP)**, a tela traz uma frase pronta e o botão **Copiar frase**:

> Se conecta no MCP da Salinha para mim: https://app-salinha.bhrx.com.br/mcp
> Se não conseguir, me explica o passo a passo.

Copie a frase e cole na sua IA. A lista **IAs ligadas** mostra os programas conectados (nome, domínio conferido e último uso), com a opção de desconectar cada um.

Se precisar conectar de outro jeito, abra a seção recolhível **Não conectou? Veja o passo a passo**: ela mostra o **Endereço para a IA** e guias por programa (Claude Code, Cursor, VS Code, entre outros, conforme a tela).

> **Aviso:** confira antes de deixar a IA apagar, expulsar ou enviar algo por você.

Documentação técnica: [Guia de MCP](/dev/mcp/).

![Configurações IA (MCP) com a frase pronta para conectar a IA e o passo a passo](/ajuda/imagens/config-ia-mcp.webp)

## Plugins

Plugins são painéis que abrem dentro de um canal, como enquete, placar, cronômetro ou joguinho. **Qualquer pessoa pode criar o seu, com ou sem saber programar.**

Em **Configurações de usuário → Plugins** há as abas **Meus plugins** e **Vitrine** (o time da Salinha confere cada plugin enviado para a vitrine).

### Criar um plugin

Criar e editar plugins é pelo computador ou pelo navegador. Clique em **Criar plugin** e escolha um caminho:

- **Criar com IA**: 1. diga o que o plugin deve fazer; 2. copie o texto pronto usando **Copiar e abrir o Claude**, **Copiar e abrir o ChatGPT** ou **Só copiar** e cole na sua IA; 3. cole a resposta inteira da IA no campo indicado.
- **Começar de um modelo**: use **Enquete rápida**, **Cronômetro do grupo** ou **Sorteio** como base.
- **Escrever o código**: escolha **Abrir o editor vazio** para colar um HTML pronto.

Depois, salve no editor. Em **Meus plugins**, cada plugin guardado na Salinha pode ser **Editado**, **Testado num canal** ou **Instalado**. Plugins enviados para a vitrine mostram selos de status e recados do time.

### Instalar e usar

No servidor, quem tem **Gerenciar servidor** instala e desinstala plugins em **Configurações do servidor → Plugins**. Depois de instalado, cada membro liga ou desliga os plugins instalados pela engrenagem/ícone de plugins na barra do canal. Ao ligar um plugin que pede permissões, aparece um aviso de consentimento para aceitar. O painel aberto fica dentro do canal.

No celular:

- **Instalar**: em **Configurações do servidor → Plugins**, ou em **Configurações → Plugins**, na aba **Vitrine**, com **Instalar num servidor**. Também dá para abrir o link de um plugin.
- **Usar**: no canal, toque em **Mais opções** → **Plugins**, ligue o que você quer e toque para abrir. Quando um plugin quer mandar uma mensagem por você, o app pergunta antes.

Documentação técnica: [Guia de plugins](/dev/plugins/).

![Configurações Plugins com Criar com IA, modelos prontos e editor](/ajuda/imagens/config-plugins.webp)

## Bots e API

Bots são ajudantes que ficam no servidor: dão boas-vindas, respondem comandos, sorteiam e avisam. **Qualquer pessoa pode criar o seu, com ou sem programar.**

Em **Configurações de usuário → Bots e API** há as abas **Meus bots**, **Vitrine** (bots públicos da comunidade) e **Tokens pessoais**. Um token pessoal deixa um programa usar a Salinha pela sua conta, só com as permissões que você marcar. Veja a [Referência da API](/dev/api/).

### Criar um bot

Clique em **Criar bot**, dê um nome e escolha em **Onde ele vai ficar** um servidor que você gerencia. Em **O que ele vai fazer**, escolha um dos três caminhos:

- **Sem código**: monte regras no formato "quando alguém entrar, mande isto", com modelos prontos e prévia em frases.
- **Com IA**: descreva o que você quer, copie o texto para a sua IA e cole a resposta, que vira regras prontas.
- **Com código**: siga três passos com o SDK em JavaScript e o token do bot.

### Regras do bot

As regras dizem o que o bot faz sozinho. No computador e no celular, você pode:

- criar com **Nova regra** ou começar pelos **Modelos prontos**;
- pedir a uma IA e usar **Colar da IA**: cole a resposta, confira o que vai mudar e escolha entre juntar às regras que já tem ou trocar todas;
- usar **Testar agora**, desligar, duplicar ou apagar cada regra.

### Ficha do bot

Depois de criado, o bot tem uma ficha com as abas **Começar**, **Perfil**, **Acesso** e **Avançado**:

- **Perfil**: altere nome, foto, banner, cor, Sobre e Descrição.
- **Acesso**: defina se ele é **Bot público** (qualquer pessoa com o link pode adicioná-lo; o link aparece) ou privado, as **Mensagens** (a chave **Ler todas as mensagens** vem desligada por padrão; ligada, o bot recebe tudo o que for escrito nos canais que ele enxerga e quem o adiciona vê o aviso), a lista **O que ele pede** (permissões padrão que quem adiciona vê e pode tirar) e a vitrine.
- **Avançado**: fica o **Token** (dá para gerar um novo; o anterior para de valer), o **Id do bot**, **Receber comandos por HTTP** (endereço de interações e chave pública, para quem tem servidor na internet) e **Apagar bot**.

### Bots no servidor

No servidor, quem tem **Gerenciar servidor** gerencia os bots em **Configurações do servidor → Bots** (até 25 bots; cargo fixo **Bots**; permissões). No celular, o caminho é o mesmo: adicione pelo link ou pela vitrine, ajuste as permissões ou tire o bot.

Documentação técnica: [Guia de bots](/dev/bots/), [Bot sem código](/dev/sem-codigo/) e [Documentação para desenvolvedores](/dev/).

![Configurações Bots e API com abas Meus bots, Vitrine e Tokens pessoais e formulário de criar bot](/ajuda/imagens/config-bots.webp)
