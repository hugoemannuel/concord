# Aplicativo no desktop

Configure a inicialização automática, a bandeja do sistema, a atualização e o overlay de voz por cima dos jogos no aplicativo desktop. Veja também o que só existe no computador e como o app Android se atualiza.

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

## O que só existe no computador

O app Android faz quase tudo o que o app do computador faz. Além de iniciar com o Windows e do overlay nos jogos, estes recursos continuam só no computador:

- **Atalhos em segundo plano:** em **Atalhos**, ative **Funcionar com o app em segundo plano** para mutar ou ensurdecer mesmo jogando ou com o app minimizado.
- **Detecção de atividade:** em **Atividade**, compartilhe automaticamente o jogo, aplicativo ou música que está aberto no computador, com controle item por item.
- **Som só da janela:** no Windows, transmita uma janela enviando apenas o som dela.
- **Trocar a tela sem encerrar:** passe de uma tela ou janela para outra no meio da transmissão.
- **Voz modificada e fundo do vídeo:** mude a sua voz na chamada, desfoque o fundo da câmera ou use uma imagem no lugar dele.
- **Ouvir mensagens de TTS:** escute em voz alta as mensagens enviadas com `/tts`.
- **Criar e editar plugins:** no celular dá para instalar e usar. Para criar, use o computador ou o navegador.
- **Ícone do app:** em **Aparência**, troque o ícone da Salinha.

Alguns desses recursos, como criar plugins, também funcionam na versão do navegador.

## Atualizar o app Android

Ao abrir a Salinha, uma versão nova é baixada sozinha e o Android pede para instalar. Se o app já estiver aberto, aparece o aviso **Tem versão nova da Salinha**, com **Atualizar** e **Agora não**.

Para procurar na hora, abra **Configurações** → **Aplicativo** e toque em **Procurar atualização**. A mesma tela mostra a versão instalada.

### Atualização obrigatória

De vez em quando, uma versão é obrigatória. Nesse caso aparece a tela **Atualização obrigatória**, e o app só continua depois que você tocar em **Atualizar agora** e instalar.

Se você estiver numa chamada, ela não é interrompida: a tela espera a chamada acabar.
