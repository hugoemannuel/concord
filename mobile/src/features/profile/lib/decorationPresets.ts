// Cópia do desktop (frontend/src/renderer/src/features/profile/lib/decorationPresets.ts): mantenha os dois iguais.
export type DecorationCategoryId =
  | 'energia'
  | 'elementos'
  | 'natureza'
  | 'fofo'
  | 'docura_encanto'
  | 'cyberpunk'
  | 'fantasia'
  | 'sombrio'
  | 'anime'
  | 'lendas_anime'
  | 'elos_brasoes'
  | 'cultura_japonesa'
  | 'retro'
  | 'minimalista'
  | 'natal'

export interface DecorationCategory {
  id: DecorationCategoryId
  label: string
}

export interface DecorationPreset {
  id: string
  name: string
  category: DecorationCategoryId
  animated: boolean
  description: string
  tags: string[]
}

export const DECORATION_CATEGORIES: readonly DecorationCategory[] = [
  { id: 'energia', label: 'Energia & Aura' },
  { id: 'elementos', label: 'Elementos' },
  { id: 'natureza', label: 'Natureza & Flores' },
  { id: 'fofo', label: 'Fofo & Bichinhos' },
  { id: 'docura_encanto', label: 'Doçura & Encanto' },
  { id: 'cyberpunk', label: 'Cyberpunk & Tech' },
  { id: 'fantasia', label: 'Fantasia & Místico' },
  { id: 'sombrio', label: 'Sombrio & Gótico' },
  { id: 'anime', label: 'Anime & Pop' },
  { id: 'lendas_anime', label: 'Lendas dos Animes' },
  { id: 'elos_brasoes', label: 'Brasões & Elos' },
  { id: 'cultura_japonesa', label: 'Cultura Japonesa' },
  { id: 'retro', label: 'Retrô & Pixel Art' },
  { id: 'minimalista', label: 'Minimalista & Elegante' },
  { id: 'natal', label: 'Natal' }
]

const p = (
  id: string,
  name: string,
  category: DecorationCategoryId,
  animated: boolean,
  description: string,
  tags: string[]
): DecorationPreset => ({ id, name, category, animated, description, tags })

export const DECORATION_PRESETS: readonly DecorationPreset[] = [
  // 1. Energia & Aura (21)
  p('fumaca_neon', 'Fumaça Neon', 'energia', true, 'Nuvem luminosa verde-lima com faíscas em volta do avatar.', ['fumaca', 'verde', 'neon']),
  p('fumaca_neon_rosa', 'Fumaça Neon Rosa', 'energia', true, 'Nuvem luminosa rosa-magenta com faíscas neon em volta.', ['fumaca', 'rosa', 'neon']),
  p('fumaca_neon_roxa', 'Fumaça Neon Roxa', 'energia', true, 'Nuvem luminosa roxa-violeta vibrante com brilho neon.', ['fumaca', 'roxo', 'violeta', 'neon']),
  p('fumaca_neon_ciano', 'Fumaça Neon Ciano', 'energia', true, 'Nuvem luminosa azul-ciano elétrica com faíscas ao redor.', ['fumaca', 'ciano', 'azul', 'neon']),
  p('portal_galactico', 'Portal Galáctico', 'energia', true, 'Espiral cósmica em azul e roxo orbitando o perfil.', ['portal', 'espaco', 'roxo']),
  p('chamas_violeta', 'Chamas Violeta', 'energia', true, 'Labaredas magenta e violeta subindo pelas bordas.', ['fogo', 'roxo', 'aura']),
  p('chamas_esmeralda', 'Chamas Esmeralda', 'energia', true, 'Labaredas verde-esmeralda místicas ardendo ao redor do avatar.', ['fogo', 'verde', 'esmeralda', 'chamas']),
  p('chamas_carmesim', 'Chamas Carmesim', 'energia', true, 'Fogo carmesim profundo e intenso envolvendo o contorno.', ['fogo', 'vermelho', 'carmesim', 'chamas']),
  p('chamas_douradas', 'Chamas Douradas', 'energia', true, 'Labaredas douradas solares brilhando em chamas contínuas.', ['fogo', 'ouro', 'dourado', 'chamas']),
  p('devaneios_coloridos', 'Devaneios', 'energia', true, 'Nuvens neon coloridas e brilhos flutuando ao redor.', ['devaneios', 'colorido', 'neon']),
  p('anel_eletrico', 'Anel Elétrico', 'energia', true, 'Descargas elétricas azuladas pulsando ao redor.', ['raio', 'eletrico', 'azul']),
  p('aura_esmeralda', 'Aura Esmeralda', 'energia', true, 'Orbes de energia verde esmeralda flutuando suavemente.', ['verde', 'esmeralda', 'aura']),
  p('vortice_cosmico', 'Vórtice Cósmico', 'energia', true, 'Redemoinho estelar profundo com poeira brilhante.', ['vortice', 'espaco', 'estrelas']),
  p('onda_plasma', 'Onda Plasma', 'energia', true, 'Anel ondulante de plasma ciano e rosa.', ['plasma', 'ciano', 'rosa']),
  p('prisma_arco_iris', 'Prisma', 'energia', true, 'Espectro arco-íris refratado em movimento contínuo.', ['arco-iris', 'cores', 'prisma']),
  p('pulso_rubi', 'Pulso Rubi', 'energia', true, 'Ondas de choque rubi irradiando do contorno.', ['vermelho', 'rubi', 'pulso']),
  p('nevoa_artica', 'Névoa Ártica', 'energia', true, 'Bruma glacial azul-clara envolvendo o avatar.', ['nevoa', 'gelo', 'azul']),
  p('raio_dourado', 'Raio Dourado', 'energia', true, 'Relâmpagos dourados de alta tensão em volta.', ['ouro', 'raio', 'amarelo']),
  p('eclipse_solar', 'Eclipse Solar', 'energia', true, 'Coroa solar flamejante cercando um anel escuro.', ['sol', 'eclipse', 'laranja']),
  p('halo_neon_azul', 'Halo Neon Azul', 'energia', false, 'Anel duplo em neon azul brilhante e nítido.', ['neon', 'azul', 'halo']),
  p('holograma_ciano', 'Holograma', 'energia', false, 'Aros holográficos futuristas em ciano e lilás.', ['holograma', 'ciano', 'futuro']),

  // 2. Elementos (15)
  p('fogo_vivo', 'Fogo Vivo', 'elementos', true, 'Chamas intensas alaranjadas ardendo ao redor.', ['fogo', 'chamas', 'laranja']),
  p('chamas_azuis', 'Chamas Azuis', 'elementos', true, 'Fogo azul incandescente em constante movimento.', ['fogo', 'azul', 'chamas']),
  p('gelo_cristalino', 'Gelo Cristalino', 'elementos', true, 'Cristais de gelo cintilantes na moldura.', ['gelo', 'cristal', 'frio']),
  p('neve_caindo', 'Neve Caindo', 'elementos', true, 'Flocos de neve delicados dançando ao redor.', ['neve', 'inverno', 'branco']),
  p('tempestade_eletrica', 'Tempestade Elétrica', 'elementos', true, 'Raios de tempestade rasgando o contorno.', ['tempestade', 'raio', 'chuva']),
  p('ondas_do_mar', 'Ondas do Mar', 'elementos', true, 'Fluxo oceânico azul-turquesa com espuma.', ['mar', 'agua', 'ondas']),
  p('magma_vulcanico', 'Magma', 'elementos', true, 'Lava incandescente rachando a borda vulcânica.', ['lava', 'vulcao', 'fogo']),
  p('folhas_outono', 'Folhas de Outono', 'elementos', true, 'Folhas douradas e âmbar girando na brisa.', ['outono', 'folhas', 'laranja']),
  p('vento_espiral', 'Vento Espiral', 'elementos', true, 'Correntes de ar prateadas girando sem parar.', ['vento', 'ar', 'brisa']),
  p('vento_esmeralda', 'Vento Esmeralda', 'elementos', true, 'Correntes de vento esverdeadas em espiral envolvendo o avatar.', ['vento', 'verde', 'esmeralda', 'ar', 'brisa']),
  p('vento_celeste', 'Vento Celeste', 'elementos', true, 'Rajadas de ar azul-celeste girando em espiral contínua.', ['vento', 'azul', 'celeste', 'ar', 'brisa']),
  p('vento_dourado', 'Vento Dourado', 'elementos', true, 'Redemoinho de ventos dourados cortando o contorno.', ['vento', 'dourado', 'ouro', 'ar', 'brisa']),
  p('nuvem_chuvosa', 'Nuvem Chuvosa', 'elementos', true, 'Nuvens macias no topo com gotas de chuva caindo.', ['nuvem', 'chuva', 'agua']),
  p('areia_dourada', 'Areia Dourada', 'elementos', false, 'Anel dourado texturizado com brilho de deserto.', ['areia', 'dourado', 'deserto']),
  p('aurora_boreal', 'Aurora Boreal', 'elementos', false, 'Degradê polar em verde, ciano e violeta.', ['aurora', 'polar', 'verde']),

  // 3. Natureza & Flores (12)
  p('valsa_borboletas', 'Valsa das Borboletas', 'natureza', true, 'Borboletas luminosas batendo asas ao redor.', ['borboleta', 'asas', 'lilas']),
  p('rosas_brancas', 'Rosas Brancas', 'natureza', true, 'Guirlanda de rosas brancas com brilho suave.', ['rosas', 'flores', 'branco']),
  p('sakura_caindo', 'Sakura Caindo', 'natureza', true, 'Flores de cerejeira rosadas em movimento.', ['sakura', 'cerejeira', 'rosa']),
  p('lotus_brilhante', 'Lótus Brilhante', 'natureza', true, 'Pétalas de lótus iluminadas por magia natural.', ['lotus', 'flor', 'rosa']),
  p('vinhas_misticas', 'Vinhas Místicas', 'natureza', true, 'Ramos verdes vivos entrelaçados no círculo.', ['vinhas', 'verde', 'planta']),
  p('vagalumes', 'Vagalumes', 'natureza', true, 'Pontos de luz verde-amarelados piscando na floresta.', ['vagalumes', 'luz', 'floresta']),
  p('flores_noturnas', 'Flores Noturnas', 'natureza', true, 'Flores índigo e violeta com brilho crepuscular.', ['flores', 'noite', 'roxo']),
  p('cogumelos_magicos', 'Cogumelos Mágicos', 'natureza', true, 'Guirlanda encantada de cogumelos coloridos.', ['cogumelo', 'floresta', 'magia']),
  p('chuva_petalas', 'Chuva de Pétalas', 'natureza', true, 'Pétalas rubras e rosadas flutuando ao redor.', ['petalas', 'rosa', 'flores']),
  p('jardim_dourado', 'Jardim Dourado', 'natureza', false, 'Coroa floral amarela e dourada campestre.', ['flores', 'amarelo', 'jardim']),
  p('girassois', 'Girassóis', 'natureza', false, 'Girassóis vibrantes emoldurando o avatar.', ['girassol', 'amarelo', 'sol']),
  p('folhagem_tropical', 'Folhagem Tropical', 'natureza', false, 'Folhas tropicais exuberantes em tons de verde.', ['tropical', 'folhas', 'verde']),

  // 4. Fofo & Bichinhos (15)
  p('macacao_panda', 'Macacão de Panda', 'fofo', true, 'Capuz lilás fofinho de panda com zíper embaixo.', ['panda', 'capuz', 'lilas']),
  p('gato_preto', 'Gato Preto', 'fofo', true, 'Capuz de gatinho preto com guizo dourado e bigodes.', ['gato', 'preto', 'fofo']),
  p('gato_branco', 'Gato Branco', 'fofo', true, 'Capuz de gatinho branco com guizo dourado.', ['gato', 'branco', 'kawaii']),
  p('gato_rosa', 'Gato Rosa', 'fofo', true, 'Capuz de gatinho rosa pastel com guizo dourado.', ['gato', 'rosa', 'pastel']),
  p('orelhas_coelho', 'Orelhas de Coelho', 'fofo', true, 'Orelhinhas de coelho macias balançando no topo.', ['coelho', 'orelhas', 'rosa']),
  p('gatinho_lua', 'Gatinho na Lua', 'fofo', true, 'Lua crescente com gatinho dormindo e estrelas.', ['lua', 'gato', 'estrelas']),
  p('capivara_zen', 'Capivara Zen', 'fofo', true, 'Capivara relaxando no topo com tangerina na cabeça.', ['capivara', 'zen', 'fofo']),
  p('raposa_laranja', 'Raposa', 'fofo', true, 'Orelhas e cauda fofa de raposa laranja.', ['raposa', 'laranja', 'bichinho']),
  p('axolote_rosa', 'Axolote', 'fofo', true, 'Moldura rosada fofa inspirada em axolote.', ['axolote', 'rosa', 'agua']),
  p('nuvem_arco_iris', 'Nuvem Arco-Íris', 'fofo', true, 'Arco-íris vibrante com nuvens fofas nas laterais.', ['nuvem', 'arco-iris', 'fofo']),
  p('sushi_salmao', 'Sushi de Salmão', 'fofo', true, 'Nigiri de salmão fofinho com alga nori coroando o perfil.', ['sushi', 'salmao', 'comida']),
  p('sapo_fofo', 'Sapo Fofo', 'fofo', false, 'Moldura verde simpática de sapinho.', ['sapo', 'verde', 'fofo']),
  p('urso_polar', 'Urso Polar', 'fofo', false, 'Capuz nevado de ursinho polar aconchegante.', ['urso', 'branco', 'gelo']),
  p('cachorrinho', 'Cachorrinho', 'fofo', false, 'Orelhinhas caramelo de cachorrinho amigável.', ['cachorro', 'caramelo', 'pet']),
  p('pato_nuvem', 'Pato na Nuvem', 'fofo', false, 'Nuvem macia em tons amarelos e brancos.', ['pato', 'nuvem', 'amarelo']),
  p('abelhinha_mel', 'Abelinha', 'fofo', true, 'Abelhinha fofa com antenas, asinhas translúcidas e gotas de mel dourado.', ['abelha', 'abelhinha', 'mel', 'fofo']),
  p('joaninha_jardim', 'Joaninha', 'fofo', true, 'Folhagem fresca com joaninhas vermelhas, trevos e gotas de orvalho.', ['joaninha', 'jardim', 'folha', 'fofo']),
  p('ursinho_mel', 'Ursinho Mel', 'fofo', true, 'Orelhas de ursinho caramelo com mel escorrendo e lacinho doce.', ['urso', 'ursinho', 'mel', 'fofo']),
  p('coelho_laco', 'Coelho com Laço', 'fofo', true, 'Orelhas macias de coelho com laço lavanda-rosa e pompom.', ['coelho', 'laco', 'pastel', 'fofo']),
  p('gatinho_morango', 'Gatinho Morango', 'fofo', true, 'Orelhinhas de gatinho rosadas com morangos frescos e folhinhas.', ['gato', 'gatinho', 'morango', 'fofo']),
  p('ovelhinha_nuvem', 'Ovelhinha Nuvem', 'fofo', true, 'Lã macia em nuvens fofas com orelhinhas caídas e estrelas.', ['ovelha', 'ovelhinha', 'nuvem', 'fofo']),

  // 5. Doçura & Encanto (20)
  p('hello_kitty_laco', 'Hello Kitty', 'docura_encanto', true, 'Orelhinhas brancas clássicas com laço vermelho brilhante e halo perolado.', ['hello kitty', 'sanrio', 'laco', 'gatinha', 'kawaii']),
  p('kuromi_capuz', 'Kuromi', 'docura_encanto', true, 'Capuz preto de duas pontas com caveirinha rosa e brilho violeta.', ['kuromi', 'sanrio', 'capuz', 'roxo', 'kawaii']),
  p('my_melody_touca', 'My Melody', 'docura_encanto', true, 'Touca rosa-bebê com orelha dobrada, flor amarela e rendinha delicada.', ['my melody', 'sanrio', 'coelha', 'rosa', 'kawaii']),
  p('cinnamoroll_nuvem', 'Cinnamoroll', 'docura_encanto', true, 'Orelhas brancas esvoaçantes, nuvens azul-celeste e lacinho pastel.', ['cinnamoroll', 'sanrio', 'nuvem', 'azul', 'kawaii']),
  p('pompompurin_boina', 'Pompompurin', 'docura_encanto', true, 'Boina marrom icônica, orelhinhas amarelas amanteigadas e patinhas.', ['pompompurin', 'sanrio', 'boina', 'amarelo', 'kawaii']),
  p('pochacco_orelhas', 'Pochacco', 'docura_encanto', true, 'Orelhinhas caídas pretas, bandana vermelha e patinhas em brilho celeste.', ['pochacco', 'sanrio', 'cachorrinho', 'kawaii']),
  p('princesa_tiana', 'Princesa Tiana', 'docura_encanto', true, 'Tiara dourada de folhas com lírio-d\'água encantado e vaga-lumes.', ['tiana', 'princesa', 'lirio', 'verde', 'disney']),
  p('princesa_rapunzel', 'Princesa Rapunzel', 'docura_encanto', true, 'Trança dourada com flores lilases, sol real e lanternas flutuantes.', ['rapunzel', 'princesa', 'tranca', 'flores', 'lanternas']),
  p('princesa_branca_neve', 'Branca de Neve', 'docura_encanto', true, 'Laço vermelho de cetim com maçã encantada e halo azul-royal e ouro.', ['branca de neve', 'princesa', 'maca', 'laco']),
  p('princesa_ariel', 'Ariel', 'docura_encanto', true, 'Anel turquesa com escamas nacaradas, tridente dourado, conchas e pérolas.', ['ariel', 'princesa', 'sereia', 'concha', 'perola']),
  p('princesa_bela', 'Bela', 'docura_encanto', true, 'Aro ouro-champanhe com arabescos e rosa vermelha encantada brilhante.', ['bela', 'princesa', 'rosa', 'ouro']),
  p('barbie_glam', 'Barbie Glam', 'docura_encanto', true, 'Anel rosa-choque cintilante com coroa-coração fashion e estrelas brilhantes.', ['barbie', 'glam', 'rosa', 'coroa', 'brilho']),
  p('laco_coquette', 'Laço Coquette', 'docura_encanto', true, 'Grande laço rosa de cetim com caudas ondulantes, rendinha e corações.', ['coquette', 'laco', 'cetim', 'rosa', 'delicado']),
  p('morango_doce', 'Morango Doce', 'docura_encanto', true, 'Borda creme-chantilly com morangos frescos, florzinhas e corações.', ['morango', 'doce', 'vermelho', 'rosa']),
  p('algodao_doce', 'Algodão-Doce', 'docura_encanto', true, 'Nuvens macias em degradê rosa e azul-bebê com estrelinhas pastel.', ['algodao doce', 'nuvem', 'pastel', 'rosa', 'azul']),
  p('coracao_cristal', 'Coração Cristal', 'docura_encanto', true, 'Aro facetado em quartzo rosa com gema lapidada e corações luminosos.', ['cristal', 'coracao', 'quartzo', 'rosa', 'gema']),
  p('perolas_laco', 'Pérolas & Laço', 'docura_encanto', true, 'Colar de pérolas nacaradas com laço elegante rosa-champanhe e ouro.', ['perolas', 'laco', 'elegante', 'rosa', 'champanhe']),
  p('coelho_gloss_preto', 'Orelhas Coelho Pretas', 'docura_encanto', true, 'Orelhas de coelho assimétricas em preto brilhante com reflexo gloss.', ['coelho', 'orelhas', 'preto', 'gloss', 'vinil']),
  p('coelho_gloss_rosa', 'Orelhas Coelho Rosas', 'docura_encanto', true, 'Orelhas de coelho assimétricas em rosa brilhante com reflexo gloss.', ['coelho', 'orelhas', 'rosa', 'gloss', 'vinil']),
  p('coelho_gloss_branco', 'Orelhas Coelho Brancas', 'docura_encanto', true, 'Orelhas de coelho assimétricas em branco perolado com reflexo gloss.', ['coelho', 'orelhas', 'branco', 'gloss', 'vinil']),

  // 5. Cyberpunk & Tech (12)
  p('hud_neon_rosa', 'HUD Neon Rosa', 'cyberpunk', true, 'Interface tática rosa neon com segmentos giratórios.', ['hud', 'cyberpunk', 'rosa']),
  p('circuito_ciano', 'Circuito Ciano', 'cyberpunk', true, 'Trilhas de circuito digital em azul-ciano.', ['circuito', 'tech', 'ciano']),
  p('glitch_rgb', 'Glitch RGB', 'cyberpunk', true, 'Interferência cromática RGB ao redor do avatar.', ['glitch', 'rgb', 'erro']),
  p('visor_scifi', 'Visor Sci-Fi', 'cyberpunk', true, 'Mira futurista azul e laranja de visor espacial.', ['scifi', 'visor', 'futuro']),
  p('matrix_digital', 'Matrix Digital', 'cyberpunk', true, 'Anel de código verde neon em fluxo constante.', ['matrix', 'codigo', 'verde']),
  p('radar_holografico', 'Radar Holográfico', 'cyberpunk', true, 'Varredura holográfica esmeralda em órbita.', ['radar', 'holograma', 'verde']),
  p('synthwave_sol', 'Synthwave', 'cyberpunk', true, 'Anel retrô-futurista em rosa, laranja e roxo.', ['synthwave', 'retrowave', 'neon']),
  p('scanner_laser', 'Scanner Laser', 'cyberpunk', true, 'Feixes laser vermelhos escaneando o contorno.', ['laser', 'scanner', 'vermelho']),
  p('overclock_vermelho', 'Overclock', 'cyberpunk', true, 'HUD de alta performance em vermelho e âmbar.', ['overclock', 'gamer', 'vermelho']),
  p('headset_gamer', 'Headset Gamer', 'cyberpunk', false, 'Headset azul com detalhes neon verde-lima.', ['headset', 'gamer', 'fone']),
  p('pixel_cyber', 'Pixel Cyber', 'cyberpunk', false, 'Circuitos neon em rosa e ciano estáticos.', ['cyber', 'rosa', 'ciano']),
  p('terminal_verde', 'Terminal Verde', 'cyberpunk', false, 'Moldura estilo terminal clássico verde fósforo.', ['terminal', 'hacker', 'verde']),

  // 7. Fantasia & Místico (12)
  p('asas_anjo', 'Asas de Anjo', 'fantasia', true, 'Asas emplumadas brancas abrindo nas laterais.', ['asas', 'anjo', 'branco']),
  p('asas_sombrias', 'Asas Sombrias', 'fantasia', true, 'Asas escuras com aura violeta mística.', ['asas', 'sombrio', 'roxo']),
  p('coroa_real', 'Coroa Real', 'fantasia', true, 'Coroa dourada cravejada de rubi no topo.', ['coroa', 'ouro', 'rei']),
  p('halo_dourado', 'Halo Dourado', 'fantasia', true, 'Auréola celestial flutuando acima do avatar.', ['halo', 'dourado', 'anjo']),
  p('runas_arcanas', 'Runas Arcanas', 'fantasia', true, 'Círculo rúnico brilhante em azul e violeta.', ['runas', 'magia', 'arcano']),
  p('lua_estrelas', 'Lua e Estrelas', 'fantasia', true, 'Arco celestial dourado com estrelas brilhantes.', ['lua', 'estrelas', 'ouro']),
  p('dragao_oriental', 'Dragão Oriental', 'fantasia', true, 'Energia dracônica em ciano e dourado.', ['dragao', 'oriental', 'ouro']),
  p('fenix_flamejante', 'Fênix', 'fantasia', true, 'Plumas de fogo renascendo ao redor do perfil.', ['fenix', 'fogo', 'lendario']),
  p('portao_celestial', 'Portão Celestial', 'fantasia', true, 'Halo divino branco e lilás com estrelas.', ['celestial', 'luz', 'magia']),
  p('espadas_cruzadas', 'Espadas Cruzadas', 'fantasia', false, 'Anel metálico de aço e ouro medieval.', ['espada', 'medieval', 'guerreiro']),
  p('cajado_cristal', 'Cajado de Cristal', 'fantasia', false, 'Gemas arcanas em roxo e azul cristalino.', ['cristal', 'mago', 'roxo']),
  p('constelacao_azul', 'Constelação', 'fantasia', false, 'Mapa estelar azul-celeste ligando estrelas.', ['estrelas', 'ceu', 'azul']),

  // 8. Sombrio & Gótico (12)
  p('caveiras_fumaca', 'Caveiras de Fumaça', 'sombrio', true, 'Caveiras sombrias cercadas por fumaça cinza.', ['caveira', 'fumaca', 'gotico']),
  p('teia_aranha', 'Teia e Aranha', 'sombrio', true, 'Teia prateada no topo com aranha espreitando.', ['aranha', 'teia', 'terror']),
  p('morcegos_noturnos', 'Morcegos Noturnos', 'sombrio', true, 'Morcegos voando sob um halo noturno.', ['morcego', 'noite', 'vampiro']),
  p('olhos_escuridao', 'Olhos na Escuridão', 'sombrio', true, 'Brilho sombrio vermelho e roxo na borda.', ['olhos', 'escuro', 'vermelho']),
  p('nevoa_fantasma', 'Névoa Fantasma', 'sombrio', true, 'Bruma espectral cinza-azulada em movimento.', ['fantasma', 'nevoa', 'espectro']),
  p('lua_de_sangue', 'Lua de Sangue', 'sombrio', true, 'Lua crescente carmesim cercada por brasas.', ['lua', 'sangue', 'vermelho']),
  p('centopeia_neon', 'Centopeia Neon', 'sombrio', true, 'Criatura articulada verde-turquesa contornando o círculo.', ['centopeia', 'neon', 'verde']),
  p('espinhos_escarlate', 'Espinhos Escarlate', 'sombrio', true, 'Espinhos góticos em vermelho e grafite.', ['espinhos', 'vermelho', 'gotico']),
  p('laminas_goticas', 'Lâminas Góticas', 'sombrio', true, 'Lâminas prateadas com brilho violeta.', ['laminas', 'prata', 'gotico']),
  p('correntes_prata', 'Correntes Prateadas', 'sombrio', false, 'Elos metálicos prateados em volta do perfil.', ['correntes', 'prata', 'metal']),
  p('chifres_sombrios', 'Chifres Sombrios', 'sombrio', false, 'Anel escuro com aura rubra intensa.', ['chifres', 'escuro', 'vermelho']),
  p('rosas_negras', 'Rosas Negras', 'sombrio', false, 'Guirlanda gótica de rosas escuras e cinzas.', ['rosas', 'preto', 'gotico']),

  // 9. Anime & Pop (12)
  p('espirito_azul', 'Espírito Azul', 'anime', true, 'Espírito azul flutuante com faixa escura e crachá.', ['anime', 'espirito', 'azul']),
  p('aura_dourada_batalha', 'Aura Dourada', 'anime', true, 'Aura de energia dourada estilo batalha shonen.', ['aura', 'dourado', 'anime']),
  p('petalas_batalha', 'Pétalas de Batalha', 'anime', true, 'Pétalas carmesim girando em torno do herói.', ['petalas', 'batalha', 'vermelho']),
  p('linhas_velocidade', 'Linhas de Velocidade', 'anime', true, 'Traços de velocidade estilo mangá em movimento.', ['velocidade', 'manga', 'acao']),
  p('estrelas_kawaii', 'Estrelas Kawaii', 'anime', true, 'Estrelinhas coloridas vibrantes estilo pop.', ['kawaii', 'estrelas', 'colorido']),
  p('coracoes_flutuantes', 'Corações Flutuantes', 'anime', true, 'Corações cor-de-rosa flutuando pela borda.', ['coracao', 'rosa', 'amor']),
  p('brilho_idol', 'Brilho Idol', 'anime', true, 'Brilhos cintilantes de palco em rosa e dourado.', ['idol', 'brilho', 'pop']),
  p('selo_magico', 'Selo Mágico', 'anime', true, 'Círculo de garota mágica rosa e dourado.', ['magico', 'anime', 'rosa']),
  p('corte_katana', 'Corte de Katana', 'anime', true, 'Lâmina energética azul cortando o ar.', ['katana', 'espada', 'azul']),
  p('mascara_kitsune', 'Máscara Kitsune', 'anime', false, 'Anel tradicional branco, vermelho e ouro.', ['kitsune', 'japao', 'mascara']),
  p('shuriken_kunai', 'Shuriken e Kunai', 'anime', true, 'Shurikens de aço e kunais girando em alta velocidade ao redor do avatar.', ['ninja', 'shuriken', 'kunai', 'aco']),
  p('bandana_ninja', 'Bandana de Konoha', 'anime', false, 'Bandana ninja azul com placa metálica e símbolo da Folha de Konoha.', ['ninja', 'bandana', 'konoha', 'naruto']),

  // 10. Retrô & Pixel Art (11)
  p('moldura_8bit_dourada', 'Moldura 8-Bit Dourada', 'retro', true, 'Borda pixelada dourada com brilho arcade.', ['8bit', 'pixel', 'ouro']),
  p('coracoes_pixel', 'Corações Pixel', 'retro', true, 'Corações de vida em pixel art pulsando.', ['pixel', 'coracao', 'jogo']),
  p('coracoes_pixel_rosa', 'Corações Pixel Rosa', 'retro', true, 'Corações de vida em pixel art em tons de rosa claro.', ['pixel', 'coracao', 'rosa', 'fofo', 'pastel']),
  p('moedas_arcade', 'Moedas Arcade', 'retro', true, 'Moedinhas douradas estilo fliperama.', ['moeda', 'arcade', 'ouro']),
  p('fogo_pixel', 'Fogo Pixel', 'retro', true, 'Chamas quadriculadas em estilo 8-bit.', ['fogo', 'pixel', '8bit']),
  p('tv_glitch', 'TV Glitch', 'retro', true, 'Estática pixelada estilo TV antiga.', ['tv', 'glitch', 'pixel']),
  p('estrelas_16bit', 'Estrelas 16-Bit', 'retro', true, 'Estrelas pixeladas girando em estilo 16-bit.', ['estrelas', '16bit', 'retro']),
  p('nuvem_pixel', 'Nuvem Pixel', 'retro', false, 'Blocos celestes claros em pixel art.', ['nuvem', 'pixel', 'azul']),
  p('espada_rpg', 'Espada RPG', 'retro', false, 'Moldura clássica de equipamento RPG retrô.', ['rpg', 'espada', 'pixel']),
  p('fita_vhs', 'Fita VHS', 'retro', false, 'Borda retrô inspirada em fitas dos anos 80.', ['vhs', 'anos80', 'retro']),
  p('controle_retro', 'Controle Retrô', 'retro', false, 'Contorno pixelado cinza, vermelho e índigo.', ['controle', 'game', 'retro']),

  // 11. Minimalista & Elegante (10)
  p('gradiente_aurora', 'Gradiente Aurora', 'minimalista', true, 'Degradê suave em verde, azul e roxo girando.', ['gradiente', 'suave', 'aurora']),
  p('brilho_sutil', 'Brilho Sutil', 'minimalista', true, 'Anel prateado discreto com pequenos brilhos.', ['sutil', 'prata', 'clean']),
  p('confete_festivo', 'Confete Festivo', 'minimalista', true, 'Confetes coloridos celebrando ao redor.', ['confete', 'festa', 'colorido']),
  p('estrelinhas_delicadas', 'Estrelinhas Delicadas', 'minimalista', true, 'Pequenas estrelas douradas muito discretas.', ['estrelinhas', 'ouro', 'delicado']),
  p('anel_dourado', 'Anel Dourado', 'minimalista', false, 'Aro fino e elegante em ouro polido.', ['anel', 'dourado', 'ouro']),
  p('anel_prata', 'Anel Prata', 'minimalista', false, 'Aro limpo em prata metálica.', ['anel', 'prata', 'minimal']),
  p('perolas', 'Pérolas', 'minimalista', false, 'Colar contínuo de pérolas claras ao redor.', ['perolas', 'branco', 'elegante']),
  p('diamantes', 'Diamantes', 'minimalista', false, 'Facetas cristalinas brilhando discretamente.', ['diamante', 'cristal', 'azul']),
  p('borda_cristal', 'Borda Cristal', 'minimalista', false, 'Contorno translúcido em cristal e lilás.', ['cristal', 'lilas', 'clean']),
  p('gradiente_por_do_sol', 'Gradiente Pôr do Sol', 'minimalista', false, 'Aro liso em degradê quente de pôr do sol.', ['por-do-sol', 'gradiente', 'laranja']),

  // 11. Lendas dos Animes (30)
  p('luffy_chapeu_palha', 'Chapéu de Palha', 'lendas_anime', true, 'O icônico chapéu de palha do Luffy pousado no topo do avatar.', ['luffy', 'pirata', 'chapeu', 'anime']),
  p('naruto_nove_caudas', 'Manto Nove Caudas', 'lendas_anime', true, 'Orelhas e nove caudas flamejantes de chakra alaranjado.', ['naruto', 'raposa', 'chakra', 'anime']),
  p('zoro_tres_espadas', 'Três Lâminas', 'lendas_anime', true, 'Bandana, três brincos dourados e três katanas em fúria esmeralda.', ['zoro', 'espada', 'katana', 'anime']),
  p('sasuke_relampago', 'Relâmpago Carmesim', 'lendas_anime', true, 'Aura roxa sombria com tomoes carmesim e raios azuis.', ['sasuke', 'raio', 'roxo', 'anime']),
  p('ichigo_lua_negra', 'Ichigo Hollow', 'lendas_anime', true, 'Meia máscara Hollow listrada com lâmina negra e Getsuga carmesim.', ['ichigo', 'bleach', 'mascara', 'hollow', 'anime']),
  p('goku_super_aura', 'Aura Super Guerreiro', 'lendas_anime', true, 'Picos de energia dourada e faíscas elétricas em batalha.', ['goku', 'saiyajin', 'ouro', 'anime']),
  p('gojo_vazio_roxo', 'Vazio Infinito', 'lendas_anime', true, 'Orbes azul e carmesim colidindo num turbilhão violeta.', ['gojo', 'roxo', 'infinito', 'anime']),
  p('tanjiro_onda_agua', 'Respiração da Água', 'lendas_anime', true, 'Ondas japonesas clássicas em azul e espuma branca.', ['tanjiro', 'agua', 'ondas', 'anime']),
  p('jojo_ameacador', 'Ameaçador', 'lendas_anime', true, 'Ideogramas ameaçadores pulsando em aura roxa dramática.', ['jojo', 'ameacador', 'roxo', 'manga']),
  p('alquimista_circulo', 'Círculo de Transmutação', 'lendas_anime', true, 'Selo geométrico alquímico girando com faíscas rubras.', ['alquimista', 'circulo', 'magia', 'anime']),
  p('anime_raiva', 'Veia de Raiva', 'lendas_anime', true, 'Rabiscos vermelhos de fúria mangá com símbolo de veia e balão.', ['raiva', 'manga', 'engracado', 'anime']),
  p('anime_timido', 'Tímido', 'lendas_anime', true, 'Dedinhos tímidos apontando e corações cor-de-rosa flutuando.', ['timido', 'fofo', 'coracao', 'anime']),
  p('naruto_cabelo', 'Cabelo do Naruto', 'lendas_anime', true, 'Cabelo loiro espetado clássico e bandana de Konoha sobre o avatar.', ['naruto', 'cabelo', 'konoha', 'anime']),
  p('goku_cabelo_ssj', 'Cabelo Super Saiyajin', 'lendas_anime', true, 'Coroa dourada espetada de Super Saiyajin com raios azuis.', ['goku', 'saiyajin', 'cabelo', 'dourado', 'anime']),
  p('goku_cabelo_base', 'Cabelo do Goku', 'lendas_anime', false, 'Cabelo preto espetado assimétrico clássico com brilho anime.', ['goku', 'cabelo', 'dragonball', 'anime']),
  p('akatsuki_nuvens', 'Nuvens da Akatsuki', 'lendas_anime', true, 'Nuvens vermelhas icônicas e gola escura da organização ninja.', ['akatsuki', 'nuvens', 'itachi', 'naruto', 'anime']),
  p('sharingan_anel', 'Olhos Sharingan', 'lendas_anime', true, 'Três tomoes giratórios com chamas negras violeta em órbita.', ['sharingan', 'sasuke', 'itachi', 'olho', 'anime']),
  p('luffy_gear5', 'Gear 5 Nika', 'lendas_anime', true, 'Cabelo branco flamejante no topo, nuvens e raios divinos.', ['luffy', 'gear5', 'nika', 'onepiece', 'anime']),
  p('chopper_chapeu', 'Chapéu do Chopper', 'lendas_anime', true, 'Chapéu rosa com X branco frontal e chifres de rena nas laterais.', ['chopper', 'chapeu', 'rena', 'onepiece', 'anime']),
  p('law_chapeu', 'Chapéu do Law', 'lendas_anime', true, 'Chapéu branco malhado com cúpula azul translúcida ao redor.', ['law', 'room', 'chapeu', 'onepiece', 'anime']),
  p('ace_chapeu', 'Chapéu do Ace', 'lendas_anime', true, 'Chapéu laranja com contas vermelhas, broches e chamas vivas.', ['ace', 'fogo', 'chapeu', 'onepiece', 'anime']),
  p('gojo_venda', 'Venda do Gojo', 'lendas_anime', true, 'Cabelo branco espetado e venda preta com aura dos Seis Olhos.', ['gojo', 'venda', 'jujutsu', 'anime']),
  p('sukuna_marcas', 'Rei das Maldições', 'lendas_anime', true, 'Cabelo rosa espetado, marcas negras tribais e chamas carmesim.', ['sukuna', 'maldicao', 'jujutsu', 'anime']),
  p('tanjiro_brincos', 'Brincos Hanafuda', 'lendas_anime', true, 'Anel xadrez verde e preto com os brincos do sol nascente.', ['tanjiro', 'hanafuda', 'brincos', 'demon', 'anime']),
  p('nezuko_bambu', 'Bambu da Nezuko', 'lendas_anime', true, 'Cabelo com pontas laranja, laço rosa e bambu tradicional.', ['nezuko', 'bambu', 'demon', 'anime']),
  p('zenitsu_trovao', 'Respiração do Trovão', 'lendas_anime', true, 'Cabelo dourado espetado, padrão triangular e relâmpagos amarelos.', ['zenitsu', 'trovao', 'raio', 'demon', 'anime']),
  p('pikachu_orelhas', 'Orelhas Elétricas', 'lendas_anime', true, 'Orelhas amarelas com pontas pretas, bochechas rubras e faíscas.', ['pikachu', 'pokemon', 'orelhas', 'eletrico', 'anime']),
  p('eva_unidade01', 'Mecha Unidade 01', 'lendas_anime', true, 'Chifre frontal roxo e verde neon com ombreiras e campo hexagonal.', ['evangelion', 'eva', 'mecha', 'roxo', 'anime']),
  p('sailor_tiara', 'Tiara Lunar', 'lendas_anime', true, 'Tiara dourada com gema rubi, lua crescente e brilho mágico.', ['sailor', 'tiara', 'lua', 'magico', 'anime']),
  p('dragon_esferas', 'Esferas do Dragão', 'lendas_anime', true, 'As sete esferas alaranjadas estreladas orbitando em aura dourada.', ['esferas', 'dragao', 'dragonball', 'ouro', 'anime']),
  p('sanji_diable', 'Perna Negra', 'lendas_anime', true, 'Terno preto com botões dourados, fumaça e chama Diable Jambe na base.', ['sanji', 'onepiece', 'diable', 'fogo', 'anime']),
  p('frieren_cajado', 'Maga Élfica', 'lendas_anime', true, 'Manto branco e ouro da Frieren com brincos rubi, cajado lunar e flores azuis.', ['frieren', 'maga', 'cajado', 'brincos', 'anime']),
  p('rengoku_chamas', 'Hashira das Chamas', 'lendas_anime', true, 'Haori branco com línguas de fogo e guarda flamejante dourada.', ['rengoku', 'hashira', 'chamas', 'demon', 'anime']),
  p('kakashi_anbu', 'Ninja Copiador', 'lendas_anime', true, 'Colete Jonin verde-oliva com espiral rubra, Sharingan e raios Chidori.', ['kakashi', 'sharingan', 'chidori', 'naruto', 'anime']),
  p('levi_tropa', 'Asas da Liberdade', 'lendas_anime', true, 'Manto verde da Tropa de Exploração com correias, lâminas DMT e brasão alado.', ['levi', 'tropa', 'aot', 'asas', 'anime']),
  p('denji_serra', 'Motosserra Demoníaca', 'lendas_anime', true, 'Dentes metálicos de motosserra girando com cordinha de partida amarela.', ['denji', 'chainsaw', 'motosserra', 'pochita', 'anime']),
  p('killua_relampago', 'Velocidade Divina', 'lendas_anime', true, 'Gola azul e branca com ioiôs metálicos estrelados e raios Kanmuru.', ['killua', 'hxh', 'ioio', 'raio', 'anime']),
  p('jotaro_corrente', 'Estrela de Platina', 'lendas_anime', true, 'Gola preta com corrente de ouro pendente, broche estelar e brilho violeta.', ['jotaro', 'jojo', 'corrente', 'estrela', 'anime']),
  p('shinobu_borboleta', 'Hashira dos Insetos', 'lendas_anime', true, 'Anel padrão asa de borboleta turquesa e lilás com presilha kanzashi.', ['shinobu', 'borboleta', 'demon', 'hashira', 'anime']),
  p('guts_marca', 'Espadachim Negro', 'lendas_anime', true, 'Armadura Berserker segmentada com Marca do Sacrifício rubra e Dragonslayer.', ['guts', 'berserk', 'espada', 'marca', 'anime']),
  p('edward_alquimista', 'Alquimista de Aço', 'lendas_anime', true, 'Casaco vermelho, Automail prateado, cruz Flamel e relógio federal.', ['edward', 'fma', 'alquimista', 'automail', 'anime']),
  p('saitama_heroi', 'Herói da Capa', 'lendas_anime', true, 'Traje amarelo com capa branca esvoaçante e luvas vermelhas de combate.', ['saitama', 'onepunch', 'heroi', 'capa', 'anime']),
  p('pokemon_charizard', 'Charizard', 'lendas_anime', true, 'Asas dracônicas turquesa, chifres e cauda flamejante em chamas vivas.', ['pokemon', 'charizard', 'fogo', 'dragao', 'anime']),
  p('pokemon_squirtle', 'Squirtle', 'lendas_anime', true, 'Óculos do Esquadrão Squirtle, casco clássico, cauda espiral e jatos d\'água.', ['pokemon', 'squirtle', 'agua', 'oculos', 'anime']),
  p('pokemon_bulbasaur', 'Bulbasaur', 'lendas_anime', true, 'Bulbo verde no topo, chicotes de vinha entrelaçados e folhas navalha.', ['pokemon', 'bulbasaur', 'bubasauro', 'planta', 'folha', 'anime']),
  p('pokemon_gengar', 'Gengar', 'lendas_anime', true, 'Espinhos sombrios, olhos rubi, sorriso travesso e Bolas Sombrias violetas.', ['pokemon', 'gengar', 'fantasma', 'sombrio', 'roxo', 'anime']),
  p('pokemon_eevee', 'Eevee', 'lendas_anime', true, 'Orelhas de raposa caramelo, juba creme felpuda, cauda e brilhos elementais.', ['pokemon', 'eevee', 'raposa', 'fofo', 'anime']),

  // 12. Cultura Japonesa (12)
  p('portal_torii', 'Portal Torii', 'cultura_japonesa', true, 'Portal tradicional vermelho coroando o perfil com flores de sakura.', ['torii', 'japao', 'templo', 'sakura']),
  p('onda_kanagawa', 'Grande Onda', 'cultura_japonesa', true, 'Ondas clássicas estilo ukiyo-e em azul profundo e espuma branca.', ['onda', 'kanagawa', 'ukiyoe', 'japao']),
  p('lanternas_chochin', 'Lanternas Chochin', 'cultura_japonesa', true, 'Lanternas japonesas vermelhas iluminadas balançando ao lado.', ['lanterna', 'chochin', 'festival', 'japao']),
  p('maneki_neko', 'Gato da Sorte', 'cultura_japonesa', true, 'Gatinho branco da sorte acenando com coleira rubra e moeda dourada.', ['maneki', 'gato', 'sorte', 'japao']),
  p('daruma_sorte', 'Daruma', 'cultura_japonesa', false, 'Boneco tradicional vermelho e dourado símbolo de sorte e foco.', ['daruma', 'sorte', 'vermelho', 'japao']),
  p('leque_sensu', 'Leque Sensu', 'cultura_japonesa', true, 'Leques tradicionais abertos em carmesim, ouro e cerejeira.', ['leque', 'sensu', 'ouro', 'japao']),
  p('carpas_koi', 'Carpas Koi', 'cultura_japonesa', true, 'Duas carpas Koi nadando em harmonia sobre águas tranquilas.', ['koi', 'carpa', 'peixe', 'japao']),
  p('ramen_tigela', 'Tigela de Ramen', 'cultura_japonesa', true, 'Tigela tradicional com narutomaki, hashis e vapor quente.', ['ramen', 'comida', 'hashi', 'japao']),
  p('onigiri_fofo', 'Onigiri', 'cultura_japonesa', false, 'Bolinhos de arroz triangulares envoltos em alga nori com carinhas.', ['onigiri', 'arroz', 'comida', 'japao']),
  p('guarda_chuva_wagasa', 'Guarda-Chuva Wagasa', 'cultura_japonesa', true, 'Sombrinha japonesa vermelha clássica sob pétalas e garoa leve.', ['wagasa', 'guarda-chuva', 'sakura', 'japao']),
  p('origami_tsuru', 'Tsurus de Origami', 'cultura_japonesa', true, 'Grous de papel dobrado coloridos voando em paz ao redor.', ['origami', 'tsuru', 'papel', 'japao']),
  p('mascara_oni', 'Máscara Hannya', 'cultura_japonesa', true, 'Máscara folclórica vermelha com chifres dourados e cordão sagrado.', ['hannya', 'oni', 'mascara', 'japao']),
  p('elo_ferro', 'Elo Ferro', 'elos_brasoes', false, 'Brasão pesado de ferro forjado com placa angular e rebites industriais.', ['elo', 'ferro', 'lol', 'brasao']),
  p('elo_bronze', 'Elo Bronze', 'elos_brasoes', false, 'Brasão em bronze escovado com asas laterais curtas e emblema hexagonal.', ['elo', 'bronze', 'lol', 'brasao']),
  p('elo_prata', 'Elo Prata', 'elos_brasoes', false, 'Aro de aço prateado chanfrado com gema celeste no topo.', ['elo', 'prata', 'lol', 'brasao']),
  p('elo_ouro', 'Elo Ouro', 'elos_brasoes', true, 'Brasão real dourado com asas esculpidas e centelhas solares.', ['elo', 'ouro', 'dourado', 'lol', 'brasao']),
  p('elo_platina', 'Elo Platina', 'elos_brasoes', true, 'Armadura turquesa chanfrada com asas gêmeas e brilho aquático.', ['elo', 'platina', 'turquesa', 'lol', 'brasao']),
  p('elo_esmeralda', 'Elo Esmeralda', 'elos_brasoes', true, 'Moldura nobre em ouro e esmeralda com cristal facetado no topo.', ['elo', 'esmeralda', 'verde', 'lol', 'brasao']),
  p('elo_diamante', 'Elo Diamante', 'elos_brasoes', true, 'Asas triplas de cristal azul celeste e névoa radiante.', ['elo', 'diamante', 'azul', 'lol', 'brasao']),
  p('elo_mestre', 'Elo Mestre', 'elos_brasoes', true, 'Brasão ametista majestoso com chifres triplos e gemas arcanas.', ['elo', 'mestre', 'roxo', 'lol', 'brasao']),
  p('elo_grao_mestre', 'Elo Grão-Mestre', 'elos_brasoes', true, 'Asas pontiagudas em carmesim e ouro sob aura flamejante.', ['elo', 'grao mestre', 'vermelho', 'lol', 'brasao']),
  p('elo_desafiante', 'Elo Desafiante', 'elos_brasoes', true, 'Coroa suprema em ouro solar, turquesa e asas celestiais.', ['elo', 'desafiante', 'challenger', 'lol', 'brasao']),
  p('brasao_imperio_rubro', 'Império Rubro', 'elos_brasoes', true, 'Anel dourado com asas carmesim, borlas imperiais e névoa rubra.', ['brasao', 'imperio', 'rubro', 'vermelho', 'ouro']),
  p('brasao_vazio_crescente', 'Vazio Crescente', 'elos_brasoes', true, 'Duas lâminas em lua crescente dourada envolvendo orbes violetas.', ['brasao', 'vazio', 'crescente', 'roxo', 'orbe']),
  p('brasao_lamina_cosmica', 'Lâmina Cósmica', 'elos_brasoes', true, 'Penas metálicas prateadas envoltas em energia cósmica violeta.', ['brasao', 'cosmica', 'lamina', 'prata', 'roxo']),
  p('brasao_kraken_abissal', 'Kraken Abissal', 'elos_brasoes', true, 'Tentáculos bioluminescentes, arpões e mandíbulas ósseas.', ['brasao', 'kraken', 'abissal', 'tentaculo', 'verde']),
  p('brasao_nevoa_arruinada', 'Névoa Arruinada', 'elos_brasoes', true, 'Anel sombrio com presas ósseas e névoa espectral esmeralda.', ['brasao', 'nevoa', 'arruinada', 'ilhas', 'verde']),
  p('brasao_forja_solar', 'Forja Solar', 'elos_brasoes', true, 'Raios dourados rotativos e gema incandescente de Solari.', ['brasao', 'solar', 'fogo', 'ouro']),
  p('brasao_eclipse_lunar', 'Eclipse Lunar', 'elos_brasoes', true, 'Crescentes de prata escura com fulgor índigo e cristal lunar.', ['brasao', 'lunar', 'eclipse', 'prata', 'roxo']),
  p('brasao_draconico_fogo', 'Brasão Dracônico', 'elos_brasoes', true, 'Chifres de dragão dourados, presas e brasas em erupção.', ['brasao', 'dragao', 'fogo', 'vermelho']),
  p('brasao_serpente_abismo', 'Serpente do Abismo', 'elos_brasoes', true, 'Tentáculos cianos de águas profundas com placa chanfrada.', ['brasao', 'serpente', 'abismo', 'mar']),
  p('brasao_espectro_gelo', 'Espectro Glacial', 'elos_brasoes', true, 'Asas de gelo facetado azul claro com névoa congelante.', ['brasao', 'gelo', 'glacial', 'azul']),
  p('brasao_hextech', 'Armadura Hextech', 'elos_brasoes', true, 'Placas de latão polido movidas a cristais hexagonais cianos.', ['brasao', 'hextech', 'ouro', 'ciano']),
  p('brasao_quimtech', 'Forja Quimtech', 'elos_brasoes', true, 'Blindagem industrial verde-ácida com cápsulas tóxicas.', ['brasao', 'quimtech', 'verde', 'industrial']),
  p('brasao_celestial_estrela', 'Coroa Celestial', 'elos_brasoes', true, 'Asas cósmicas rosadas e gema estelar de quatro pontas.', ['brasao', 'celestial', 'estrela', 'rosa']),
  p('brasao_rosa_cristal', 'Rosa de Cristal', 'elos_brasoes', true, 'Gemas pontiagudas em quartzo rosa com reflexo diamante.', ['brasao', 'rosa', 'cristal', 'gema']),
  p('brasao_vazio_escarlate', 'Vazio Escarlate', 'elos_brasoes', true, 'Crescentes metálicos sombrios em carmesim pulsante.', ['brasao', 'vazio', 'escarlate', 'vermelho']),
  p('brasao_samurai_jade', 'Samurai de Jade', 'elos_brasoes', true, 'Elmo kabuto dourado com ombreiras em jade esmeralda.', ['brasao', 'samurai', 'jade', 'kabuto']),
  p('brasao_valquiria_luz', 'Valquíria Dourada', 'elos_brasoes', true, 'Asas angélicas em ouro reluzente e safira celestial.', ['brasao', 'valquiria', 'asas', 'ouro']),
  p('brasao_corvo_sombrio', 'Ordem do Corvo', 'elos_brasoes', true, 'Asas de obsidiana chanfrada com gema arcana violeta.', ['brasao', 'corvo', 'sombrio', 'roxo']),
  p('brasao_tempestade_ouro', 'Tempestade Dourada', 'elos_brasoes', true, 'Asas reais com descargas elétricas azuis ao redor.', ['brasao', 'tempestade', 'raio', 'ouro']),
  p('brasao_aco_runico', 'Aço Rúnico', 'elos_brasoes', false, 'Escudo estático de aço escuro chanfrado com placa rúnica.', ['brasao', 'aco', 'runico', 'metal']),

  // 15. Natal (8)
  p('natal_gorro', 'Gorro do Papai Noel', 'natal', true, 'Gorro vermelho de veludo com barra felpuda e pompom balançando.', ['natal', 'gorro', 'papai noel', 'vermelho']),
  p('natal_guirlanda', 'Guirlanda', 'natal', false, 'Coroa de ramos de pinheiro com frutinhas e laço vermelho.', ['natal', 'guirlanda', 'pinheiro', 'laco']),
  p('natal_pisca_pisca', 'Pisca-pisca', 'natal', true, 'Fio de lâmpadas coloridas acendendo em turnos em volta.', ['natal', 'pisca-pisca', 'luzes', 'colorido']),
  p('natal_bengala_doce', 'Bengala Doce', 'natal', false, 'Aro listrado de bala vermelha e branca com o gancho da bengala.', ['natal', 'bengala', 'doce', 'listrado']),
  p('natal_flocos', 'Flocos de Neve', 'natal', true, 'Flocos de cristal com brilho frio girando devagar em volta.', ['natal', 'neve', 'flocos', 'gelo']),
  p('natal_rena', 'Galhadas de Rena', 'natal', true, 'Galhadas e orelhinhas de rena por cima, com guizo dourado embaixo.', ['natal', 'rena', 'galhada', 'guizo']),
  p('natal_bolas', 'Bolas de Natal', 'natal', true, 'Ramo de pinheiro no topo com bolas vermelhas e douradas balançando.', ['natal', 'bolas', 'enfeite', 'pinheiro']),
  p('natal_laco', 'Laço de Presente', 'natal', true, 'Fita vermelha de presente em volta com laço dourado brilhante.', ['natal', 'presente', 'laco', 'fita'])
]
