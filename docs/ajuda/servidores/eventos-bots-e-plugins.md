# Eventos, bots, webhooks e plugins

Configure quem pode organizar eventos no servidor, adicione bots da comunidade, crie webhooks para integrar alertas externos e instale plugins para expandir o que os canais podem fazer.

## Eventos

Na seção **Configurações do servidor → Eventos**, você define quais cargos podem criar, editar e excluir eventos do servidor. Essa configuração vale para todos os eventos da comunidade.

> **Atenção:** A seção **Eventos** só aparece para o **dono do servidor** e para os cargos que receberam explicitamente a permissão de **Configurar eventos**. Ter apenas o cargo **Administrador** não libera essa aba automaticamente.

Para marcar eventos, confirmar presença e entender a sala privada e os lembretes, veja [Eventos do servidor](/ajuda/servidores/eventos-do-servidor/).

## Bots

Em **Configurações do servidor → Bots** (exige **Gerenciar servidor**), você gerencia os bots da comunidade instalados no servidor:

- **Adicionar e remover bots**: coloque bots no servidor ou retire os que não são mais necessários.
- **Controlar permissões**: ajuste o que cada bot pode fazer para mantê-lo limitado apenas aos canais e ações de que precisa.
- Cada servidor conta com o cargo fixo **Bots**, associado aos bots adicionados, e suporta até `25` bots por servidor.

### Atendimento por ticket

O bot **Ticket** já vem pronto: cada pessoa abre um canal que só ela e a equipe veem.

1. Em **Configurações de usuário → Bots e API → Vitrine**, procure **Ticket** e adicione ao seu servidor.
2. No canal em que o botão vai ficar, escreva `/painel`. Só quem tem **Gerenciar servidor** consegue.
3. Quem precisar de ajuda toca em **Abrir ticket**. O canal aparece para a pessoa e para os cargos que moderam o servidor.
4. Terminou? Toque em **Fechar ticket** dentro do canal e confirme.

> **Atenção:** Fechar um ticket apaga o canal e todas as mensagens dele. Não dá para desfazer.

Quer mudar os textos ou escolher quem atende? Crie o seu bot e use o modelo **Ticket** em **Sem código**.

Para criar bots e plugins pelo próprio aplicativo, com ou sem programação, veja [IA, bots e plugins](/ajuda/conta/ia-bots-e-plugins/).

## Webhooks

A seção **Webhooks** (exige **Gerenciar servidor**) permite criar endereços de URL que enviam mensagens diretamente para um canal específico, sem precisar de conta ou login. Você também pode acessar os webhooks ligados a um canal diretamente pela tela de edição daquele canal.

Webhooks são ideais para receber avisos automáticos de outros serviços, como atualizações do GitHub, alertas de monitoramento ou notificações enviadas por um script próprio.

No celular, abra **Configurações do servidor → Webhooks** ou segure o dedo no canal e toque em **Editar canal**. Lá você cria o webhook e pode **Copiar endereço**, **Testar agora** ou apagar. **Ver como usar** traz exemplos prontos.

> **Cuidado com a URL do webhook:** Qualquer pessoa ou sistema que tiver o link do webhook consegue enviar mensagens no canal escolhido. Nunca publique a URL em lugares públicos. Se ela vazar, use **Gerar endereço novo** ou apague o webhook.

## Plugins

Em **Configurações do servidor → Plugins** (exige **Gerenciar servidor**), você instala e desinstala plugins disponíveis para a comunidade.

Plugins adicionam painéis interativos dentro dos canais, como enquetes, placares, cronômetros e outras ferramentas. Depois que um plugin é instalado no servidor, cada membro liga e usa os seus pela barra do canal. No celular, eles ficam no canal, em **Mais opções** → **Plugins**.

## Quer criar seus próprios bots, webhooks ou plugins?

A Salinha tem uma área completa de documentação para quem quer automatizar o servidor ou criar novas ferramentas — com opções sem código, com ajuda de IA ou programando:

| O que você quer fazer | Onde começar |
|---|---|
| Visão geral e primeiros passos | [Documentação para desenvolvedores](/dev/) |
| Montar um bot com regras prontas, sem programar | [Bot sem código](/dev/sem-codigo/) |
| Programar um bot com comandos, eventos e API | [Guia de bots](/dev/bots/) |
| Enviar avisos automáticos para um canal | [Guia de webhooks](/dev/webhooks/) |
| Criar um painel interativo dentro do canal | [Guia de plugins](/dev/plugins/) |
| Conectar sua IA à Salinha | [Guia de MCP](/dev/mcp/) |
