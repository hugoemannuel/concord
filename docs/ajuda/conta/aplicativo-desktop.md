# Aplicativo no desktop

Configure a inicialização automática, o comportamento na bandeja do sistema, a atualização automática e o overlay de voz por cima dos jogos no aplicativo desktop da Salinha.

## Onde configurar

Acesse **Configurações do aplicativo** → **Aplicativo**.

> **Nota:** as opções desta tela variam conforme o sistema operacional (Windows ou Linux) e não se aplicam à versão web no navegador.

## Inicialização e bandeja do sistema

### Iniciar com o Windows

Disponível no Windows. Quando ativada, a Salinha inicia automaticamente ao ligar o computador e fica minimizada na bandeja do sistema, pronta para receber chamadas e mensagens sem abrir a janela na sua frente.

### Minimizar para a bandeja ao fechar

Disponível no Linux quando o ambiente gráfico oferece suporte a ícones na bandeja (como KDE, Waybar ou extensão no GNOME).

- **Ligado:** clicar no botão de fechar mantém a Salinha rodando em segundo plano na bandeja, pronta para chamadas.
- **Desligado (ou sem suporte de bandeja no painel):** fechar a janela encerra o aplicativo completamente.

## Atualização automática

Disponível no Windows e nas instalações do Linux com atualização automática (AppImage ou instalação por usuário).

- **Desligado (padrão):** a Salinha baixa novas versões em segundo plano e mostra o botão **Atualizar** para você escolher quando reiniciar. Ao abrir o aplicativo, a tela de abertura continua atualizando normalmente.
- **Ligado:** assim que uma versão nova termina de baixar e passa na verificação de assinatura, a Salinha instala e reinicia sozinha, mesmo se você estiver em chamada. Em chamadas de canal de voz você volta automaticamente ao canal; chamadas em DM são encerradas.

> **Dica:** se a janela estiver minimizada na bandeja quando a atualização automática instalar, a Salinha reabre minimizada na bandeja sem interromper o que você está fazendo.

## Overlay nos jogos

No Windows, a seção **Overlay** permite ver informações da chamada sem precisar sair do jogo.

### Ativando o overlay

- **Overlay nos jogos:** mostra quem está na chamada e destaca quem está falando por cima de jogos em tela cheia em modo janela (borderless).
- **Atalho do overlay:** configure a tecla para abrir ou interagir rapidamente com o overlay durante o jogo.
- **Mostrar quem assiste a minha live:** quando você transmite a tela, exibe um ícone de olho com o número de espectadores e indica quem está assistindo.

### Posição, tamanho e opacidade

- **Posição e tamanho:** se você moveu ou redimensionou o overlay e quiser voltar ao padrão (à esquerda, no meio da tela, em tamanho normal), clique em **Restaurar posição**.
- **Opacidade do overlay:** ajuste o controle deslizante para deixar o overlay bem discreto enquanto ninguém fala, mantendo destaque visual mais forte para quem está falando no momento.

## Outros recursos exclusivos do desktop

Além da seção **Aplicativo**, usar a Salinha instalada no computador libera recursos integrados em outras áreas das configurações:

- **Atalhos em segundo plano:** em **Atalhos**, ative **Funcionar com o app em segundo plano** para mutar ou ensurdecer mesmo jogando ou com o app minimizado.
- **Detecção de atividade:** em **Atividade**, compartilhe automaticamente o jogo, aplicativo ou música que está aberto no computador, com controle item por item.
- **Notificações do sistema:** em **Notificações**, ative o alerta na barra de tarefas e os avisos nativos na área de trabalho.
