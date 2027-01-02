# ADRs (Architecture Decision Records)

Uma decisão de arquitetura por arquivo, numerada: `NNNN-titulo-curto.md`. Um ADR
não é editado depois de aceito; se a decisão mudar, escreva um novo que
**substitui** o antigo e marque o antigo como "Substituído por NNNN".

Quando escrever: ao escolher um padrão novo para uma feature, adicionar uma
dependência, criar uma pasta/camada nova ou fugir do padrão de
[docs/ai/arquitetura.md](../ai/arquitetura.md). Quando a feature só segue o
padrão existente, não precisa.

## Modelo

```markdown
# NNNN. Título no imperativo (ex.: Usar máquina de estados no fluxo de chamada)

- Status: proposto | aceito | substituído por NNNN
- Data: AAAA-MM-DD

## Contexto
O problema e as forças em jogo (o que muda junto, o que precisa escalar,
testabilidade, restrições do repo).

## Opções consideradas
1. Opção A: como resolveria, prós e contras.
2. Opção B: ...
3. Seguir o padrão atual do repo: ...

## Decisão
A escolhida e por quê (em 2–5 frases).

## Consequências
O que fica mais fácil, o que fica mais difícil, o que precisa ser feito depois.

## Fontes
- Links das referências pesquisadas.
```

## Índice

- [0001. Organizar o código por feature e infraestrutura em platform/](0001-estrutura-por-feature.md)
- [0002. Guardar o som de entrada no perfil e tocá-lo por um ouvinte do WS](0002-som-de-entrada.md)
- [0003. Reaproveitar as mensagens de canal para o chat do canal de voz](0003-chat-do-canal-de-voz.md)
- [0004. Desenhar o overlay de jogo numa janela nativa do helper no Windows](0004-overlay-nativo.md)
- [0005. Rodar o DSP do voice mod em Rust/WASM, com o .wasm commitado](0005-dsp-de-audio-em-wasm.md)
- [0006. Detectar a música tocando pelas sessões de mídia do sistema, sem dependência nova](0006-musica-em-atividade.md)
- [0007. Navegar no celular uma coluna por vez, com o painel decidido pela rota](0007-navegacao-mobile-uma-coluna.md)
- [0008. Salvar o perfil no "Aplicar" de cada editor, sem rascunho nem barra de alterações](0008-perfil-salva-no-aplicar.md)
- [0009. Tratar o dono como nível interno, sem cargos padrão além do @everyone](0009-dono-nao-e-cargo.md)
- [0010. Detectar AFK em call pelo aviso de fala do app, com o AFK filtrando as fotos das calls](0010-afk-em-call.md)
- [0011. Guardar perfis salvos com a mídia por referência, apagando o arquivo só quando ninguém mais usa](0011-perfis-salvos-midia-por-referencia.md)
- [0012. Falar as mensagens /tts no app de cada um (Web Speech), decidindo no cliente quem ouve](0012-tts-no-cliente.md)
- [0013. Mesa de áudio por servidor, com favoritos da pessoa valendo em qualquer servidor](0013-mesa-de-audio-por-servidor.md)
- [0014. No app desktop do Linux, falar o /tts com o Piper baixado no primeiro uso](0014-voz-piper-no-linux.md)
- [0015. Publicar a tela (lives) em H.264, com VP8 de reserva](0015-lives-em-h264.md)
- [0016. Dar nível ao servidor pelo que acontece nele, com teto diário por pessoa e só contas reais](0016-nivel-do-servidor.md)
- [0017. Convidar visitante para uma call com acesso escopado ao canal de voz, sem virar membro](0017-visitante-na-call.md)
- [0018. Quem está na call segue a sala de mídia (LiveKit), não só o WebSocket](0018-presenca-na-midia.md)
- [0019. O Maestro grava onde cada player estava e volta sozinho depois de o servidor reiniciar](0019-maestro-retoma-apos-reinicio.md)
- [0020. Qualidade das lives: presets com piso de 720p30, controlador próprio e vídeo na placa de vídeo](0020-qualidade-das-lives.md)
- [0021. Criar o app mobile em `mobile/` com Expo, Expo Router e Zustand](0021-app-mobile-expo.md)
- [0022. Enviar o push do app mobile direto pelo FCM, com o JWT da biblioteca padrão](0022-push-direto-pelo-fcm.md)
- [0023. Voz no app mobile com o SDK do LiveKit, atrás de uma porta `CallMedia`](0023-voz-no-app-mobile.md)
- [0024. Desenhar efeitos e recortar imagens do perfil no app mobile com o Skia](0024-skia-e-midia-no-perfil-mobile.md)
- [0025. Sons da chamada e reprodução de áudio no app mobile com o `expo-audio`](0025-sons-e-midia-no-app-mobile.md)
- [0026. Enviar anexos no app mobile com `expo-image-picker` e `expo-document-picker`](0026-anexos-no-app-mobile.md)
- [0027. Transmitir e assistir tela no app mobile (MediaProjection e assinatura sob demanda)](0027-transmissao-de-tela-no-app-mobile.md)
- [0028. Servir os instaladores do app pela GitHub Release, com os manifestos na VPS](0028-atualizacoes-pelo-github-releases.md)
- [0029. Observar as lives pelo próprio backend: Prometheus do LiveKit e telemetria do app no Postgres](0029-observabilidade-das-lives.md)
- [0030. Manter a chamada do app mobile em segundo plano com um serviço em primeiro plano (`@notifee/react-native`)](0030-servico-em-primeiro-plano-da-chamada-no-app-mobile.md)
- [0031. Transmitir a tela pelo helper Rust com o SDK Rust do LiveKit (marco 1, Linux)](0031-live-pelo-helper-rust.md)
- [0032. Sinais de qualidade das lives e calls: só o que leva a uma ação](0032-sinais-de-qualidade-das-lives-e-calls.md)
- [0033. Achar a faixa do "Ouvir também" no servidor, com APIs públicas e cache em memória](0033-links-diretos-do-ouvir-tambem.md)
- [0034. GIFs favoritos guardados no backend, por usuário, dentro de `internal/gifs`](0034-gifs-favoritos.md)
- [0035. Sons do app por pessoa: pacotes sintetizados no cliente, escolhas e áudio próprio no backend](0035-sons-do-app-personalizados.md)
- [0036. Registro de auditoria do servidor com gravação central depois da ação](0036-registro-de-auditoria.md)
- [0037. Batimento (ping/pong) no WebSocket e queda do WS não tira da call quem está na mídia](0037-batimento-do-websocket.md)
- [0038. Excluir a própria conta apagando a linha do usuário e passando as mensagens que ficam para "Usuário removido"](0038-excluir-a-propria-conta.md)
- [0039. Revogar sessões com uma versão no token de acesso e refresh token guardado como hash](0039-revogacao-de-sessao.md)
- [0040. Temas próprios da aparência: paleta gerada no cliente a partir de poucas cores, lista na conta](0040-aparencia-personalizada.md)
- [0041. Aparência v2: edição ao vivo no app inteiro, degradês, vidro e forma nos temas próprios](0041-aparencia-v2.md)
- [0042. Servidor próprio guiado por IA: build na própria VPS e app no navegador](0042-servidor-proprio-guiado-por-ia.md)
- [0043. Aparência v3: brilho visível, efeitos animados e imagem no fundo do app, mais fontes](0043-aparencia-v3.md)
- [0044. Janelinha de abertura que atualiza antes de abrir o app desktop](0044-janelinha-de-abertura-que-atualiza.md)
- [0046. Ticket de uso único e 30 s para abrir o WebSocket, no lugar do token na URL](0046-ticket-do-websocket.md)
- [0047. Som e imagem da live sincronizados (SyncStreams por sala)](0047-som-e-imagem-da-live-sincronizados.md)
- [0048. Live sem lado ímpar e republicação quando o codec falha](0048-live-sem-lado-impar-e-codec-que-falha.md)
- [0049. Guardar a ordem e as pastas de servidores por usuário como layout reconciliado em `internal/server`](0049-ordem-e-pastas-de-servidores.md)
- [0052. Arrastar canais e categorias com eventos de ponteiro e gravar a organização numa rota atômica com revisão](0052-arrastar-canais-e-categorias.md)
- [0053. KLIPY no lugar do GIPHY: os apps chamam a KLIPY direto e o servidor só entrega a configuração](0053-klipy-no-lugar-do-giphy.md)
- [0050. Customizar o servidor num domínio próprio, com a tag buscada à parte das mensagens](0050-customizacao-do-servidor.md)
- [0054. Mais efeitos e ajustes de efeito sem mexer em cada cena](0054-mais-efeitos-e-ajustes.md)
- [0051. Guardar o perfil por servidor só com o que foi sobrescrito, com o apelido como nome e o escopo por contexto no app](0051-perfil-por-servidor.md)
- [0055. Categorias como no Discord: padrões viram categorias reais, canais soltos numa lista só e categoria privada copiada nos canais](0055-categorias-normais-e-privadas.md)
- [0057. Buscar o placar na API pública da ESPN, direto do navegador do plugin](0057-placar-com-a-api-publica-da-espn.md)
- [0058. Sons de todos os servidores da pessoa na mesa de áudio](0058-sons-de-outros-servidores-na-mesa.md)
- [0059. Tipo do canal de sistema em coluna própria](0059-tipo-do-canal-de-sistema.md)
- [0061. Mensagens favoritas guardadas por referência, com o acesso conferido na leitura](0061-mensagens-favoritas.md)
- [0056. Mostrar os plugins da comunidade como página do autor num iframe isolado](0056-plugins-em-iframe-isolado.md)
- [0062. Encaminhar mensagens copiando o conteúdo e guardando a origem em forwarded_from](0062-encaminhar-mensagens.md)
- [0063. Pôr alguém de castigo nas calls do servidor, direto ou por votação da call](0063-castigo-na-call.md)
- [0065. Mencionar cargo pelo nome no texto, com os ids escolhidos enviados pelo app](0065-mencao-de-cargo-pelo-nome.md)
- [0067. Métricas da API por minuto e da VPS no Postgres, lidas pelo próprio backend](0067-metricas-da-api-e-da-vps.md)
- [0068. Relatório de erros do app: grupos por impressão digital e pilha traduzida no servidor](0068-relatorio-de-erros-do-app.md)
- [0069. Medir o aparelho (app lento, travado ou pesado) com agregados por minuto feitos no app](0069-metricas-do-aparelho.md)
- [0070. Telemetria das calls e lives no app Android: a mesma rota, cópia adaptada e três sinais do celular](0070-telemetria-de-calls-e-lives-no-android.md)
- [0071. Avisar falhas e limites em canais de sistema do servidor dos devs, com um motor de regras no backend](0071-alertas-em-canais-do-servidor-dos-devs.md)
- [0073. Codec e decodificação da live: marca que não se renova, tempo do motor nativo, H.265 que não decodifica e camada baixa por decodificador](0073-codec-e-decodificacao-da-live.md)
- [0075. Molduras de avatar como catálogo de presets servidos pelo backend em WebP](0075-molduras-preset-no-backend.md)
- [0076. Atalhos com qualquer tecla: um modelo só, e o global híbrido (hotkey do sistema + hook)](0076-atalhos-qualquer-tecla.md)
- [0077. Som de saída no perfil, no mesmo caminho do som de entrada](0077-som-de-saida.md)
- [0079. Créditos pré-pagos com Stripe Checkout hospedado e razão próprio](0079-creditos-stripe-checkout-e-razao-proprio.md)
- [0080. Recarga de créditos por cripto com a NOWPayments](0080-recarga-por-cripto-nowpayments.md)
- [0081. Palpites por pontos nas lives e resultado automático pela Riot (LoL)](0081-palpites-por-pontos-e-riot.md)
- [0082. Copiar o texto da mensagem no app mobile com `expo-clipboard`](0082-copiar-texto-no-app-com-expo-clipboard.md)
- [0085. Pix dentro do app por PaymentIntent confirmado no servidor](0085-pix-no-app-por-payment-intent.md)
- [0086. Um saldo só: pontos comprados (R$ 1 = 1 ponto) usados nos palpites](0086-pontos-comprados-usados-nos-palpites.md)
- [0087. Tocar vídeo dentro do chat do app com `expo-video`](0087-video-no-chat-do-app-com-expo-video.md)
- [0088. Enviar pontos do saldo a um amigo, sem restrição de origem](0088-enviar-pontos-do-saldo.md)
- [0089. Som da live no perfil, no mesmo caminho dos sons de entrada e saída](0089-som-da-live.md)
- [0090. Sortear os eventos de XP antes e gravar no banco](0090-eventos-de-xp-sorteados.md)
- [0092. Anúncios de novidade que abrem uma vez por aparelho, na vaga das Novidades](0092-anuncios-unicos-no-aparelho.md)
- [0093. Avisos enviados pelo time a qualquer momento, com o conteúdo no servidor](0093-avisos-enviados-a-qualquer-momento.md)
- [0094. Telas de conta com o visual fixo da landing e a fonte Caveat no app](0094-telas-de-conta-noite-e-fonte-caveat.md)
- [0095. Limpeza do próprio histórico pelo apagador das mensagens temporárias](0095-limpeza-de-mensagens-pelo-apagador-das-temporarias.md)
- [0096. Mandar comunicado pela DM do Salinha Bot por uma rota só da própria máquina](0096-comunicado-pela-dm-do-salinha-bot.md)
- [0097. Painel do time em `/admin`, dentro do monólito, com auditoria própria](0097-painel-do-time-em-admin.md)
- [0098. Comunicados e apoio no painel do time, com a sessão do time tech](0098-comunicados-e-apoio-no-painel-do-time.md)
- [0099. Guardar a cor livre e o degradê do banner do servidor como lista de cores e ângulo, com um degradê da paleta de reserva](0099-cor-livre-e-degrade-no-banner-do-servidor.md)
- [0100. Registro de má conduta com provas, visto só ao analisar um pedido de entrada](0100-registro-de-ma-conduta-visto-ao-aprovar-entrada.md)
- [0101. Tema sazonal de Natal: uma camada por cima da escolha de tema, com arte e sons gravados](0101-tema-sazonal-de-natal.md)
- [0102. Guardar denúncias de mensagens e perfis com snapshot imutável da evidência e roteamento servidor/Salinha](0102-denuncias-com-snapshot-de-evidencia.md)
- [0103. Resultado automático dos palpites no TFT, como segundo resolver com chave própria](0103-palpites-automaticos-no-tft.md)
- [0104. Resultado automático dos palpites pelo histórico do jogador (Dota 2 e CS2)](0104-palpites-pelo-historico-dota-e-cs2.md)
- [0105. Licenciar o código sob a AGPL-3.0](0105-licenca-agpl.md)
- [0107. Palpite automático do LoL e do TFT abre com o jogo em qualquer ponto](0107-palpite-automatico-com-o-jogo-em-qualquer-ponto.md)
- [0108. Presentes de Natal sorteados e contados no servidor, com badge e bônus de XP](0108-presentes-de-natal-sorteados-e-contados-no-servidor.md)
- [0109. Reset de senha pelo painel do time, com senha provisória fixa](0109-reset-de-senha-pelo-painel-com-senha-provisoria-fixa.md)
- [0110. Fazer o apertar para falar no áudio, com a tecla vinda da janela e do hook](0110-apertar-para-falar-no-audio.md)
- [0111. Limite de pessoas no canal de voz e canal 18+ por declaração](0111-limite-na-voz-e-canal-18.md)
- [0112. Guardar o estilo da cor e o ícone no próprio cargo, com a cor antiga como primeira cor](0112-cor-em-degrade-e-icone-do-cargo.md)
- [0113. Guardar a super reação na própria linha da reação e animar só pelo evento ao vivo](0113-super-reacoes.md)
- [0114. Link próprio e convites com validade num domínio próprio, com o nome buscado sem hífen](0114-link-proprio-e-convites-com-validade.md)
- [0115. Guardar tópico e post de fórum como canal filho, fora das listas de canais](0115-topico-como-canal-filho.md)
- [0116. Agendar mensagem e lembrete com um varredor só, no Postgres, e o id da mensagem decidido antes](0116-agendar-mensagem-e-lembrete.md)
- [0118. Ícone do app no aparelho e "digitando" da conta, com o estilo posto pelo servidor](0118-icone-do-app-e-digitando-personalizado.md)
- [0119. Boas-vindas guiadas, com a trava das regras dentro do cálculo de permissões](0119-boas-vindas-guiadas-do-servidor.md)
- [0120. Estatísticas do servidor em agregados fechados uma vez por dia, com piso de 5 pessoas](0120-estatisticas-do-servidor.md)
- [0121. Tratar a chamada em grupo como sala com toque por pessoa, num tipo próprio](0121-chamada-em-grupo.md)
- [0122. Levar o som do aparelho na transmissão de tela do app, por uma segunda conexão](0122-som-da-transmissao-no-app-mobile.md)
- [0123. Festas em tela cheia, uma vez por conta, com a data no servidor](0123-festas-em-tela-cheia-uma-vez-por-conta.md)
- [0124. Pacote de figurinhas do app na mesma tabela das de servidor, aberto só na temporada](0124-pacote-de-figurinhas-de-natal.md)
- [0125. Retrospectiva do ano contada na hora, em telas cheias desenhadas pelo próprio app](0125-retrospectiva-do-ano.md)
- [0126. Abrir a API por uma tabela que nega por padrão e levar os eventos aos bots por um barramento em memória](0126-api-publica-bots-e-gateway.md)
- [0127. Mensagem rica no formato do Discord, com reserva gravada no texto, e webhook como usuário escondido](0127-mensagens-ricas-e-webhooks.md)
- [0128. Guardar a página do plugin na Salinha, em origem opaca, com um SDK por mensagens](0128-plugins-com-pagina-hospedada-e-sdk.md)
- [0129. Interações de bot em memória, com um token por interação e a resposta igual nos três caminhos de entrega](0129-comandos-e-interacoes-dos-bots.md)
- [0130. Servidor MCP e OAuth 2.1 dentro do monólito, chamando a própria API por dentro](0130-mcp-e-oauth-dentro-do-monolito.md)
- [0131. Rodar o bot sem código com regras gatilho, condição e ação em memória, e a agenda reservada no Postgres](0131-motor-de-regras-do-bot-sem-codigo.md)
- [0132. Avisar, suspender e banir a partir da denúncia, com `users.suspended_at` como única trava](0132-aviso-e-punicao-pela-denuncia.md)
- [0133. Retrospectiva no app Android com as telas do desktop num WebView](0133-retrospectiva-no-app-via-webview.md)
- [0134. Temas no app Android: as cores são lidas na abertura e trocar reinicia o app](0134-temas-no-app-com-reinicio.md)
- [0135. Live nativa no Windows: captura, encoder e envio em Rust, até 4K a 60 fps](0135-live-nativa-no-windows.md)
- [0136. Observabilidade do motor da live: por que caiu, onde perdeu quadros e com qual codificador](0136-observabilidade-do-motor-da-live.md)
- [0137. Medir o uso do app em casa: o banco, as rotas e um lote pequeno do app, só com totais no painel](0137-uso-do-app.md)
- [0138. Quando o app relê as listas que o WebSocket mantém em dia](0138-releitura-das-listas.md)
- [0139. A imagem da live volta sozinha quando o decodificador para](0139-imagem-da-live-volta-sozinha.md)
- [0140. Copiar perfil: a personalização vai por referência à mesma imagem](0140-copiar-perfil.md)
- [0141. Apagar o #avisos e o #musica](0141-apagar-avisos-e-musica.md)
- [0142. Permissões acima de 32 bits (inteiro seguro de 53 bits) e permissão de trancar sala de voz](0142-permissoes-acima-de-32-bits-e-trancar-sala.md)
- [0143. Observabilidade de queries e render no painel do time com pgx.QueryTracer e React.Profiler](0143-observabilidade-de-queries-e-render.md)
- [0144. Servidor oficial: toda conta nasce nele, e ele não conta como servidor em comum](0144-servidor-oficial.md)
- [0145. E-mail não confirmado não bloqueia nada, só não conta para o badge dos outros](0145-email-nao-confirmado-nao-bloqueia.md)
- [0146. Sons padrão da Salinha na mesa de áudio, na mesma tabela dos sons de servidor](0146-sons-padrao-na-mesa.md)
- [0147. Servidor como terceiro alvo das denúncias, só para a equipe da Salinha](0147-denuncia-de-servidor.md)
- [0148. Guardar o fundo do servidor feito à mão num campo opcional, que o app antigo não apaga](0148-fundo-do-servidor-feito-a-mao.md)
- [0149. Completar a aba Desempenho no mesmo Postgres, com baldes somados e o eixo inteiro do período](0149-desempenho-completo-no-mesmo-postgres.md)
- [0150. Trocar a tela ou janela da live sem encerrá-la](0150-trocar-a-janela-da-live.md)
- [0152. Servidor grande leve: foto pequena feita no servidor e animação só na placa de vídeo](0152-servidor-grande-leve.md)
- [0153. Segunda fonte do Maestro: só o SoundCloud, e só com prova de que é a mesma música](0153-maestro-segunda-fonte.md)
- [0154. Suspender servidor pela tabela `servers` e barrar acesso no snapshot de permissões](0154-suspensao-de-servidor-no-painel.md)
- [0155. Ticket no bot sem código: um canal privado por atendimento, e o bot pronto que nasce no boot](0155-ticket-no-bot-sem-codigo.md)
- [0156. Música que o servidor não consegue baixar toca no player oficial do YouTube, no app de cada pessoa](0156-maestro-player-oficial.md)
- [0157. Links abrem dentro do app](0157-links-abrem-no-app.md)
- [0158. Atualização obrigatória no app Android](0158-atualizacao-obrigatoria-no-android.md)
- [0159. Usar plugins no app Android: o mesmo iframe isolado, dentro de uma página nossa na WebView](0159-plugins-no-app-android.md)
- [0160. Moderador global: suspender e banir pelo perfil, com o papel numa tabela](0160-moderador-global.md)
- [0161. Gestos no app Android: arrastar para responder e para voltar](0161-gestos-no-app-android.md)
- [0162. Anexos do chat de até 100 MB: em fluxo para o disco, com piso de espaço e limite por pessoa](0162-anexos-de-ate-100-mb.md)
- [0167. Medir o tempo do servidor, somar faixas em vez de percentis e alertar pela fração de quem usa](0167-medicoes-certas-e-alertas-que-acompanham-o-tamanho.md)
- [0168. Resumo por sessão no painel das lives, e sinais que mediam outra coisa](0168-resumo-por-sessao-no-painel-das-lives.md)
- [0164. Publicar o jogo e a música do celular, só com o app vivo e com o computador na frente](0164-atividade-no-android.md)
- [0165. Música na nota: o app corta e comprime o trecho, o servidor só guarda](0165-musica-na-nota.md)
- [0169. Mídia sem localização: apagar o metadado no lugar, no servidor, em todo upload](0169-midia-sem-localizacao.md)
