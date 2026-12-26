# 0139. A imagem da live volta sozinha quando o decodificador para

- Status: aceito
- Data: 2026-12-26
- Emenda: [0073](0073-codec-e-decodificacao-da-live.md) (parte 3, H.265 que chega e não decodifica)
- Relacionado: [0049](0049-h264-da-live-na-placa-pelo-perfil-high.md), [0135](0135-live-nativa-no-windows.md)

## Contexto

Em 14 dias (12 a 26/12) a telemetria teve 25 `decoder_falhou`, todos em H.265 e no Windows. Em 6 deles, de 5 sessões, a
imagem não voltou. O app só marcava o aparelho para a próxima abertura; a live no ar ficava como estava.

- **O decodificador morre calado.** O Chromium não tem H.265 no processador. Quando o da placa cai, o WebRTC põe no lugar o
  `NullVideoDecoder`, que engole os quadros sem erro e sem pedir quadro-chave. Das 9 sessões com ele, nenhuma voltou
  sozinha: 5 só com uma assinatura nova (a pessoa parou e voltou a assistir) e 4 nunca.
- **O processo de vídeo do Windows caiu.** Reproduzido matando o processo: a janela que já usou o WebRTC não cria mais
  decodificador da placa, nem com assinatura nova, nem em outra chamada. Só recarregando. O Chromium segue dizendo que
  decodifica H.265 na placa, então não dá para perguntar a ele.
- **A marca de 3 dias deixava a tela preta.** O LiveKit escolhe o codec pelo que a **conexão inteira** anunciou, somando os
  vídeos que a pessoa envia. O aparelho marcado não anuncia H.265 para receber, mas a câmera e a tela dele anunciavam
  para enviar, e o servidor mandava a live em H.265. Em produção, 5 sessões assim: 5 de 5 com a câmera ligada ou depois de
  transmitir na mesma chamada. Reproduzido com a câmera ligada.

## Opções consideradas

1. **Só assinar de novo.** Resolve o decodificador que morreu, não o processo de vídeo que caiu.
2. **Tirar o H.265 só daquela assinatura.** Testado: o servidor continua mandando H.265, porque guarda os codecs da conexão.
3. **Recarregar a janela.** Devolve a placa, mas derruba a chamada e apaga o que a pessoa escrevia.
4. **Pedir a camada menor ou recriar o `<video>`.** Não troca o decodificador.
5. **Assinar de novo e, se não adianta, refazer a conexão sem o H.265** (escolhida).

## Decisão

- **Detector puro** (`screenDecodeRecovery.ts`, no lugar do `screenHevcDecodeGuard`), a cada 2 s: `NullVideoDecoder` com
  quadros chegando age na hora; decodificador parado (≥ 5 quadros/s chegando, até 1 saindo, perda < 2%) age em 3 leituras
  (6 s), fora as 3 do começo da assinatura. 60 chegando e 10 saindo é placa ocupada, não parada: é do
  `screenDecodeOverload`, que pede a camada menor.
- **Primeira falha: assinatura nova** só do vídeo daquela live. O som não para.
- **Falhou de novo, ou o Chromium já não cria decodificador da placa** (`NullVideoDecoder` puro): **conexão nova sem o
  H.265** (`simulateScenario('full-reconnect')` do SDK), e o servidor manda a reserva em H.264, que tem decodificador no
  processador. Vale até recarregar. A voz da pessoa é interrompida e a câmera dela pisca para os outros, uma vez (abaixo).
- **Às vezes a conexão não pode ser refeita agora**: quem transmite pelo Chromium derrubaria a própria live, e a sala pode
  estar voltando de uma queda. Assinar de novo não resolveria, então o app espera sem gastar tentativa, confere a cada
  leitura e refaz a conexão até 2 s depois de a própria live acabar ou de a sala voltar.
- **Limites**: 3 assinaturas novas por live, e a conexão sem o H.265 uma vez por janela. Devolvem as assinaturas 5 min de
  imagem boa ou a pessoa clicar em assistir de novo; o app reaplicar a lista do que ela assiste, não. Com a conexão nova já
  pedida, as outras lives paradas não são mexidas: todas são assinadas de novo quando ela volta.
- **O que a pessoa mexe enquanto a conexão é refeita vale.** O SDK tira as faixas dela da sala e as publica de novo
  sozinho, e nesse intervalo não há publicação para mudar. O mudo é aplicado na própria faixa, que é a mesma que volta; o
  microfone trocado entra quando ela volta; a câmera e a tela desligadas são tiradas assim que o SDK as republica. Surdo
  usa o mesmo mudo, e o apertar para falar fica antes da faixa, sem depender da sala.
- **Quem não abre H.265 não o anuncia em vídeo nenhum** (`videoOffer.ts`), nem no que envia, e por isso também não transmite
  nele pelo Chromium. O motor nativo tem conexão própria e não muda. O pedido só é feito quando a lista do navegador tem
  H.265 a tirar; se ele recusar, a falha vai para a telemetria com `oferta sem H.265 recusada`.
- **A marca de 3 dias só quando a placa falha**: um decodificador novo dela existiu e também não abriu nada. Processo de
  vídeo que caiu não marca, nem a placa que já abriu H.265 na mesma chamada: se os dois decodificadores caem depois disso,
  é o driver reiniciando.
- **Quem transmite pelo Chromium** e troca de codec no ar publica a tela nova antes de tirar a antiga. Na ordem contrária
  quem assistia perdia a live e tinha de clicar de novo. A nova entra com uma cópia da captura, porque o LiveKit põe a
  segunda publicação da mesma faixa na fila até a primeira sair. Depois ela volta para a captura de sempre, mesmo que a
  saída da antiga falhe: é por ela que parar a live a encontra. No celular, a saída da antiga não apaga mais a nova.

## Consequências

- Medido no app, RTX 3070, 1080p60: queda com a live aberta, imagem de volta em ~8 s (antes, nunca); queda antes de
  assistir, ~5 s; só o decodificador, ~1 s e na placa. Uma segunda queda já em H.264 não interrompe a imagem.
- Depois de uma queda do processo de vídeo a live é decodificada no processador até o app reabrir.
- Conexão refeita, medido entre dois apps no mesmo PC: a voz some por ~0,4 s e a câmera por ~0,8 s para os outros. Pela
  internet deve levar mais (não medido).
- Ficar mudo no meio dela: nenhum pacote de som do microfone novo chegou aos outros. Antes, a tela mostrava mudo e o som
  seguia; voltar a falar tinha o efeito contrário.
- Transmitindo pelo Chromium com o processo de vídeo caído, quem assiste a uma live em H.265 fica sem imagem até parar a
  própria live; aí ela volta em ~5 s. Com o motor nativo a conexão é outra e não há espera.
- O `decoder_falhou` passa a poder ocorrer mais de uma vez por live e diz o que o app fez (`docs/OBSERVABILIDADE.md`).
- Transmitindo pelo Chromium, a queda do processo de vídeo ainda deixa o H.265 marcado como "processador" por 7 dias
  (ADR 0073), sem culpa da placa. Com o motor nativo isso não acontece.

## Não verificado

- Uma placa que recusa o H.265 de verdade (GTX 970): aqui a falha foi provocada, não é defeito da placa.
- Queda por driver travado (código 2): o teste mata o processo (código 1). O que o renderer vê é a mesma queda.
- O driver reiniciando com os dois decodificadores caindo, um navegador que recusa a oferta sem H.265 e a sala recusando a
  saída da tela antiga: só em teste automatizado.
- A troca de codec vista pelo celular: só em teste automatizado, sem aparelho.
