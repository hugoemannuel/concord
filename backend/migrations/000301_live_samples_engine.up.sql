-- O motor de cada leitura da live e onde os quadros se perdem nele (ADR 0136): cada
-- coluna responde uma pergunta que leva a uma ação (tabela no ADR). Todas nulas: versões
-- antigas do app e os outros tipos de sessão não mandam. Só números e nomes técnicos.
ALTER TABLE live_samples
    -- transmite: nativo (concord-live) ou chromium, nesta leitura (a live que cai de um
    -- para o outro é a mesma sessão).
    ADD COLUMN engine TEXT,
    -- transmite: o encoder em uso ("NVENC H.265", "libvpx") e a placa que codifica (nativo;
    -- num notebook com duas, não é a do WebGL em live_sessions.gpu).
    ADD COLUMN encoder TEXT,
    ADD COLUMN encoder_gpu TEXT,
    -- nativo: quadros novos/s que a tela ou o jogo entregou, antes de descartar o que
    -- sobra do fps escolhido. Baixo = tela parada ou jogo lento, não defeito da live.
    ADD COLUMN source_fps REAL,
    -- nativo: ms por quadro até a captura chegar à thread da live e para convertê-lo.
    ADD COLUMN capture_ms REAL,
    ADD COLUMN convert_ms REAL,
    -- nativo: quadros perdidos no intervalo por falta de textura livre e pelo encoder.
    ADD COLUMN drop_capture INT,
    ADD COLUMN drop_encode INT,
    -- transmite: a banda que o WebRTC pediu ao encoder (a enviada é bitrate_kbps).
    ADD COLUMN target_kbps INT;
