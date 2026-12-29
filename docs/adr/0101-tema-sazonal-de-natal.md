# 0101. Tema sazonal de Natal: uma camada por cima da escolha de tema, com arte e sons gravados

- Status: aceito; o modal, emendado em 2026-12-27 (ver "Emenda: conta nova não vê o modal")
- Data: 2026-12-15
- Complementa: [0040](0040-aparencia-personalizada.md), [0043](0043-aparencia-v3.md) e [0092](0092-anuncios-unicos-no-aparelho.md)

## Contexto

O dono pediu um tema de Natal completo (visual, enfeites e sons) que já chegue **ligado
para todo mundo** no deploy, com um modal "Manter tema natalino / Desabilitar". A
condição dele: quem desabilita volta **exatamente** para o tema que usava, inclusive tema
próprio e "Seguir o sistema", sem perder nada. E quem trocou algum som fica com o seu.

Forças: a escolha de tema é de cada computador (`concord:theme`, ADR 0040) e os temas
próprios ficam na conta; os sons do app eram todos sintetizados, sem arquivo de áudio; o
app empacotado roda em `file://`; nada pode pesar nem atrapalhar a leitura; sem dependência
nova; o tema não pode continuar ligado sozinho depois das festas.

O precedente do Discord pesa: em 2021 os sons de "Snowsgiving" chegaram ligados sem aviso,
a reação foi ruim e em poucas horas viraram opcionais. Por isso aqui o aviso vem antes de
qualquer outra novidade e desligar está a um clique.

## Opções consideradas

Como ligar para todos sem perder o tema da pessoa:

1. **Trocar a escolha salva e guardar um backup** do tema anterior. Simples no seletor, mas
   a volta depende de um backup que pode se perder, ficar velho ou divergir entre janelas.
2. **Camada por cima da escolha salva.** A ativação automática nunca grava em
   `concord:theme`; uma marca local por edição diz se a camada está ligada. Desligar
   devolve o tema da pessoa por construção, e o fim da temporada sai de graça.
3. **Marca na conta (servidor).** Valeria em todo aparelho, mas o tema é escolha de cada
   computador e exigiria endpoint e migration para uma coisa de três semanas.

Sons: (a) mais um pacote só sintetizado; (b) **clipes gravados, com as notas sintetizadas
de reserva**; (c) trocar os sons de quem está no padrão gravando outro pacote na conta.

Arte atrás dos painéis: (i) garantir contraste contra branco puro, como nos temas próprios
(ADR 0043), o que deixava os painéis tão opacos que a arte sumia; (ii) **medir contra o
pedaço mais claro da arte que vai no app**, já que ela é um arquivo fixo.

## Decisão

Opção 2, (b) e (ii), na pasta nova `features/seasonal`.

- **Camada** (`seasonal/lib/natalSeason.ts`): edição 2026, de 01/12/2026 a 05/01/2027 na
  data do aparelho, com a chave `salinha.natal.2026` (`layer`, `chosen`, `snow`, `sounds`,
  `fun`). O
  `settings/store/themeStore` consulta a camada: ligada, o tema em vigor é `natal` e a
  Aparência mostra "Natal" marcado, mas a escolha salva fica numa variável à parte e nunca é
  regravada. A camada desliga no "Desabilitar" do modal, ao escolher qualquer tema na
  Aparência ou no "Voltar para o meu tema"; passou 5 de janeiro, some sozinha (conferido
  também quando a janela volta ao foco). Escolher "Natal" na Aparência religa a camada em
  vez de gravar a escolha (`chosen`): quem desabilitou e mudou de ideia não perde o tema de
  antes, e o Natal continua saindo sozinho.
- **Depois de 5 de janeiro nada do Natal pode ser ligado** (pedido do dono em 15/12/2026): o
  cartão "Natal" sai da Aparência (`selectableThemes`), o pacote de sons "Natal" sai de
  Notificações (`listedPacks`, e `findPack` cai no padrão para quem o tinha escolhido), e um
  `concord:theme = natal` gravado por uma versão antiga vale como o tema padrão. As molduras
  de perfil de Natal são à parte e ficam para sempre.
- **Quem fica de fora da ativação automática**: quem escolheu "Alto contraste" ou pede mais
  contraste ao sistema (`prefers-contrast: more`), porque o Natal é translúcido sobre uma
  arte. Podem escolher "Natal" à mão; continua sendo camada.
- **Tema `natal`**: tokens em `assets/theme.css`; a arte, os enfeites e as exceções em
  `assets/themeNatal.css` (só no app; o overlay de jogo fica com as cores). Painéis
  translúcidos sobre a arte, sem o desfoque de vidro (apagava a arte no chat). O
  `natalBackdrop.test.ts` mede o contraste AA sobre o pedaço mais claro da arte
  (`assets/natal/fundo.json`, amarrado ao sha256 do arquivo) e exige que pelo menos 30% dela
  chegue ao chat. Tudo que cobre o conteúdo (gavetas, busca, tela cheia) e o modo "reduzir
  transparência" usam painéis opacos.
- **Enfeites** (`seasonal/components`): neve (pode desligar), pisca-pisca no topo e gorro
  na marca. Só `transform` e `opacity`, sem clique, parados com "reduzir movimento" e com a
  janela em segundo plano. O pisca-pisca são cinco camadas (o fio e uma por cor) que se
  repetem na largura toda e piscam inteiras. O visitante de uma call não tem a Aparência
  para desligar a neve, então fica sem ela.
- **Trenó e presentes** (`seasonal/components/FestiveShow.tsx`, opção "Papai Noel e
  presentes"): a cada 4 a 8 minutos o trenó cruza a metade de cima da janela, em sentido e
  altura sorteados, sem receber clique, e no caminho o Papai Noel joga por cima do ombro 1
  ou 2 presentes de enfeite (troca por meio segundo para o quadro `treno-jogando.webp`; o
  presente sai da mão dele, `sleighDrop`); a cada 2 a 5 minutos caem de 1 a 3 presentes
  pequenos, os únicos elementos clicáveis da decoração, que estouram em fogos (e um estalo,
  se "Sons de Natal" estiver ligado). Sorteio e relógio são puros (`flyby`, `giftDrop`,
  `fireworks`, `festiveTicker`, `festiveShow`). Nada sai com a janela em segundo plano, com
  "reduzir movimento" ou para o visitante.
- **Subida de nível**: com o tema em vigor, a subida comum (sem marco de 10 em 10 e sem
  cena própria) usa cores e formas de Natal; marcos ficam como são.
- **Sons**: `SoundPack` ganhou `clips` (carregadores de data URL). O pacote `natal` traz 18
  clipes MP3 (~150 KB no total) que entram como `?inline` e carregam sob demanda, porque
  `fetch` de arquivo local não funciona em `file://`. Com o tema em vigor e "Sons de Natal"
  ligado, quem está no pacote padrão ouve o Natal (`withNatalPack`): troca só o que toca,
  nunca o que está salvo, e o ajuste por evento, outro pacote, "Sem som" e volume zero
  continuam vencendo. Clipe que não toca cai nas notas sintetizadas.
- **Modal**: entra no registro de anúncios do ADR 0092, em primeiro da fila, só enquanto a
  camada está ligada. Fechar sem escolher conta como manter.
- **Origem dos arquivos**: a arte foi gerada com GPT Image 2.5 (via fal.ai) e as notas de
  sino, celesta e guizos com a API de efeitos sonoros do ElevenLabs, nas contas do dono, para
  a Salinha. Os clipes foram montados a partir dessas notas (afinação em lá maior, mesmo
  volume percebido do pacote padrão). Nenhum arquivo de terceiros.

## Consequências

- Presente clicável não é 100% inofensivo: se um passar em cima de um botão na hora do
  clique, o clique estoura o presente. Por isso são poucos, pequenos, e há o interruptor.
- Ligar por padrão é uma escolha do dono, não um consenso: o precedente do Discord mostra
  que parte das pessoas não gosta. O modal e os interruptores existem por causa disso.
- A escolha vale por aparelho: quem desabilita no PC vê o modal de novo no navegador.
- A edição é de 2026. Outro ano pede janela, chave e id de anúncio novos (e aí vale
  generalizar a camada para outras datas).
- O contraste sobre a arte vale para aquele arquivo: trocar a arte sem medir de novo quebra
  o teste do sha256. O pico é medido em blocos de 8 px; as luzes da vila (uns 3 px) passam
  dele e ficam de fora de propósito, porque não cobrem uma letra.
- Os clipes foram conferidos por medição (duração, parciais, volume), não de ouvido: quem
  montou não ouve áudio. Som que desagradar se troca substituindo o MP3 do evento.
- App Android fica de fora: não tem troca de tema.

## Emenda: conta nova não vê o modal (2026-12-27)

O tema continua chegando ligado para todos, mas o modal agora é só para conta criada antes de
2026-12-15 ([ADR 0092](0092-anuncios-unicos-no-aparelho.md), emenda): para quem chegou depois,
não houve troca de tema para avisar. Essa pessoa desliga em Configurações → Aparência, no
"Voltar para o meu tema" ou escolhendo qualquer outro tema.

## Fontes

- Discord, "Winter Ringtone and Sounds" (pacote sazonal com prazo e interruptor): https://support.discord.com/hc/en-us/articles/28692828968215-Winter-Ringtone-and-Sounds-2025-FAQ
- PC Gamer, sons de Snowsgiving ligados por padrão e como desligar: https://www.pcgamer.com/discord-snowsgiving-sounds-alerts-turn-off
- NME, Discord torna os sons festivos opcionais depois da reação: https://www.nme.com/news/discord-makes-festive-notifications-optional-after-user-backlash-3112980
- MDN, `prefers-reduced-transparency`: https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-transparency
- MDN, `prefers-reduced-motion`: https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion
- WCAG 2.2, 1.4.3 Contraste (mínimo): https://www.w3.org/TR/WCAG22/

## Emenda (2026-12-28): o app Android

O app ganhou o mesmo tema, com a mesma camada por cima da escolha e a mesma chave (`salinha.natal.2026`, no
`expo-secure-store`). O que muda em relação ao desktop:

- As cores são lidas na abertura ([0134](0134-temas-no-app-com-reinicio.md)), então a pergunta "o Natal vale agora?" fica em
  `mobile/src/shared/theme/natalSeason.ts`, e ligar ou desligar reinicia o app. Por isso em chamada os dois botões esperam.
  O fim da temporada vale na próxima abertura.
- Só um "Alto contraste" escolhido no app deixa a pessoa de fora da ativação automática: o Android não informa o pedido de
  contraste do sistema a tempo da abertura.
- Enfeites por cima do app (`mobile/src/features/seasonal`): pisca-pisca, neve em três faixas (seis no tablet), gorro, trenó e
  presentes, que o servidor conta como no desktop. As animações usam o `Animated` do React Native na thread da interface, sem
  passar pela árvore do React a cada quadro. Somem nas telas de chamada, para um presente nunca cair em cima de um botão, e
  com "reduzir movimento" fica só o pisca-pisca, aceso.
- Os sons de Natal, as cores de Natal da subida de nível e o rastro completo do trenó ficam só no desktop.
