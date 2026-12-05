-- Créditos: Pix dentro do app (ADR 0085). O Pix vira um PaymentIntent
-- confirmado no servidor (provedor 'stripe_pix', provedor_ref = id do
-- PaymentIntent) e o app mostra o QR e o "copia e cola". Fica gravado aqui
-- para a recarga pendente reabrir igual: {"code": "<copia e cola>",
-- "qr": "data:image/png;base64,..."} (a imagem baixada uma vez pelo
-- servidor; o app não carrega imagem de host de fora). A página de
-- instruções do Stripe vai na coluna url.
ALTER TABLE creditos_recargas ADD COLUMN IF NOT EXISTS pix JSONB;
