/* ==========================================================================
   EcoPatas - BASE DE PONTOS DE COLETA
   
   --------------------------------------------------------------------------
   ATENCAO: as coordenadas lat/lng abaixo sao APROXIMADAS (centro do bairro) e servem de reserva; os CEPs sao reais. Os registros antigos eram EXEMPLOS FICTICIOS ("dados de demonstracao").
   Nomes de estabelecimentos, enderecos e coordenadas foram inventados apenas
   para validar a experiencia da tela. Substitua por dados reais antes de
   publicar o site.

   NOVO: QUANDO planilhaUrl (mais abaixo) ESTA PREENCHIDA, OS PONTOS VEM DA PLANILHA ONLINE
   e a lista deste arquivo vira apenas o "plano B" (usada se a planilha nunca tiver carregado).
   Quem edita a planilha NAO precisa mexer aqui.

   COMO CADASTRAR UM PONTO REAL (so se NAO for usar a planilha)
   ----------------------------
   Cada item da lista precisa destes campos:

     id          string unica (ex.: "sp-centro-01")
     nome        nome do estabelecimento
     tipo        "ONG" | "Pet shop" | "Clinica veterinaria" | "Ecoponto" | "Condominio"
     endereco    rua e numero
     bairro      bairro
     cidade      cidade
     uf          sigla de 2 letras
     cep         CEP do ponto (com ou sem traco). NOVO: o site usa este CEP para buscar a
                 latitude/longitude exata do ponto (BrasilAPI) e guarda o resultado no
                 navegador. Se o CEP nao tiver coordenadas, valem os lat/lng escritos abaixo.
     telefone    telefone/WhatsApp para contato (opcional)
     horario     texto livre de horario de funcionamento
     materiais   lista de materiais aceitos (use os nomes de MATERIAIS abaixo)
     (lat/lng) NAO ficam mais aqui! Agora estao em js/coordenadas.js, uma linha por ponto,
               usando o mesmo "id". Assim voce muda a posicao sem mexer nos dados do ponto.
     obs         observacao curta (opcional)

   Para descobrir lat/lng de um endereco:
   - abra https://www.openstreetmap.org, clique com o botao direito no local
     e escolha "Mostrar endereco" / copie as coordenadas; ou
   - use o site https://nominatim.openstreetmap.org/search

   Os materiais precisam existir na lista MATERIAIS, pois ela alimenta os
   filtros da tela. Se precisar de um material novo, acrescente-o la e em
   pelo menos um ponto.
   ========================================================================== */

/* --------------------------------------------------------------------------
   CONFIGURACOES GERAIS DO SITE
   -------------------------------------------------------------------------- */
window.ECOPATAS_CONFIG = {
  /* Marca exibida no titulo do card principal */
  marca: 'EcoPatas',


  /* Distancia mxima (km, em linha reta) para ainda considerar um ponto.
     Pontos mais distantes que isso entram na lista como "fora do raio". */
  raioKm: 60,

  /* Quantos pontos exibir no mapa e na lista (do mais proximo ao mais distante) */
  limitePontos: 20,

  /* Raio (em metros) da area de incerteza desenhada em volta do CEP.
     O CEP nao aponta uma casa, e sim uma faixa de ruas. */
  raioIncertezaCepMetros: 700,

  /* ======================================================================
     PLANILHA EM TEMPO REAL  <<< PREENCHA AQUI DEPOIS DE PUBLICAR A PLANILHA >>>
     Cole entre as aspas o link CSV da planilha (passo a passo no LEIA-ME.md).
     Deixe '' (vazio) para o site usar os pontos escritos neste arquivo.
     ====================================================================== */
  planilhaUrl: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQUcIfPeYmn4KO_xswJh4DJDrpMGFAvAS7PxbUDtLfF90wGAZtyAR7xDAh2nCSPForckAVpMJ0Nx5oH/pub?gid=548658189&single=true&output=csv',

  /* De quantos em quantos minutos o site confere se a planilha mudou (com a aba aberta). */
  planilhaAtualizaMin: 2,

  /* NOVO: true = TODOS os pontos (inclusive os antigos de js/coordenadas.js) sao posicionados pelo CEP,
     do mesmo jeito que os pontos novos da planilha. coordenadas.js vira so reserva (aparece ate o CEP ser resolvido).
     false = comportamento antigo (a posicao de coordenadas.js manda). */
  posicionarPelaCep: true,

  /* Servicos publicos usados na busca por CEP (nao exigem chave de API) */
  /* CORRECAO: estes 3 enderecos tinham sumido e causavam o falso "erro de conexao" ao digitar o CEP. */
  apiBrasilApi: 'https://brasilapi.com.br/api/cep/v2/',      // 1a opcao: endereco + coordenadas
  apiViaCep: 'https://viacep.com.br/ws/',                    // 2a opcao: endereco
  apiNominatim: 'https://nominatim.openstreetmap.org/',      // converte endereco em coordenadas
  apiOpenCEP: 'https://opencep.com/v1/',                     // 3a opcao (so se as outras falharem)
  // CEP Lite: alternativa para consulta de CEP (reservado, ainda nao usado pelo app.js).
  apiCepLite: 'https://ceplite.com.br/',
  // Geoapify: conversão de endereços em coordenadas (reservado, ainda nao usado pelo app.js).
  apiGeoapify: 'https://api.geoapify.com/v1/geocode/search',
  // Google: alternativa para geocodificação (reservado, ainda nao usado pelo app.js).
  apiGoogleGeocoding: 'https://maps.googleapis.com/maps/api/geocode/json',

  /* E-mail de contato exigido pela politica de uso do Nominatim (OSM).
     Troque por um e-mail valido do projeto para uso em producao. */
  contatoTecnico: 'contato@exemplo.com.br',

  /* NOVO: false = a posicao dos pontos e a que voce escreveu em js/coordenadas.js (recomendado ao editar lat/lng).
     true  = o site busca a coordenada pelo CEP de cada ponto e SUBSTITUI a do coordenadas.js (cache de 30 dias). */
  refinarPorCep: false,

  /* Exibe a tarja de "dados de demonstracao" no site */
  modoDemonstracao: true
};

/* --------------------------------------------------------------------------
   MATERIAIS ACEITOS (alimenta os filtros e os icones da lista)
   -------------------------------------------------------------------------- */
// Lista oficial dos itens que a EcoPatas recebe. Este arquivo vem DEPOIS do pontos.js no HTML, então esta lista vence a antiga.
window.ECOPATAS_MATERIAIS = [ // abre a lista; o app.js lê esta variável para montar filtros, etiquetas e a seção Impacto
  // ---- ITENS EM DESTAQUE (cerca de 90% das entregas): destaque: true ----
  { id: 'tampinhas', rotulo: 'Tampinhas plásticas', icone: '🧴', destaque: true }, // mantém o id "tampinhas" para os pontos que já usam esse id
  { id: 'lacres', rotulo: 'Lacres de alumínio', icone: '🥫', destaque: true }, // lata de alumínio representa os lacres
  { id: 'nota-fiscal', rotulo: 'Nota Fiscal Paulista (sem CPF)', icone: '🧾', destaque: true }, // recibo representa a nota fiscal
  // ---- DEMAIS ITENS (sem destaque) ----
  { id: 'racao', rotulo: 'Ração (cães e gatos)', icone: '🦴', destaque: false }, // osso representa a ração
  { id: 'casinhas', rotulo: 'Casinhas', icone: '🏠', destaque: false }, // casinha para os animais
  { id: 'camas', rotulo: 'Camas para animais', icone: '🛏️', destaque: false }, // cama
  { id: 'cobertores', rotulo: 'Cobertores para animais', icone: '🧶', destaque: false }, // novelo representa o cobertor
  { id: 'coleiras', rotulo: 'Coleiras e guias', icone: '🦮', destaque: false }, // cão-guia com guia
  { id: 'caixas-transporte', rotulo: 'Caixas de transporte de animais', icone: '🧳', destaque: false }, // caixa/mala de transporte
  { id: 'vasilhas', rotulo: 'Vasilhas', icone: '🥣', destaque: false } // tigela para ração e água
]; // fecha a lista

/* --------------------------------------------------------------------------
   PONTOS DE COLETA (base que o site consome)
   -------------------------------------------------------------------------- */
// EcoPatas — pontos de coleta de tampinhas.
// ATENÇÃO: as coordenadas (lat/lng) agora ficam em js/coordenadas.js, ligadas a cada ponto pelo "id".
// Elas são APROXIMADAS e só valem se o CEP do ponto não trouxer coordenadas exatas.
window.ECOPATAS_PONTOS = [

  /* ===================== SÃO PAULO — CENTRO ===================== */
  { id: 'sp-aclimacao-costelao-do-boni', nome: 'Costelão do Boni', endereco: 'Rua Brás Cubas, 344', bairro: 'Aclimação', cidade: 'São Paulo', uf: 'SP', cep: '04109-040', horario: 'Ter. a dom., 11h às 22h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-bela-vista-playeasy', nome: 'Playeasy', endereco: 'Rua Pedro Taques, 47', bairro: 'Bela Vista', cidade: 'São Paulo', uf: 'SP', cep: '01415-010', horario: 'Seg. a sáb., 12h às 19h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-consolacao-shopping-frei-caneca', nome: 'Shopping Frei Caneca', endereco: 'Rua Frei Caneca, 569', bairro: 'Consolação', cidade: 'São Paulo', uf: 'SP', cep: '01307-001', horario: 'Diariamente, durante o horário de funcionamento do shopping', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-liberdade-angry-cat-coffee-shop', nome: 'Angry Cat Coffee Shop', endereco: 'Rua Galvão Bueno, 387', bairro: 'Liberdade', cidade: 'São Paulo', uf: 'SP', cep: '01506-000', horario: 'Ter. a dom., 11h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-higienopolis-kahu', nome: 'Kahu - O Lar do seu Pet', endereco: 'Rua Dr. Gabriel dos Santos, 55', bairro: 'Higienópolis', cidade: 'São Paulo', uf: 'SP', cep: '01231-010', horario: 'Seg. a sex., 8h às 19h | Sáb., 9h às 17h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-se-instituto-edison', nome: 'Instituto Edison', endereco: 'Rua Tabatinguera, 122', bairro: 'Sé', cidade: 'São Paulo', uf: 'SP', cep: '01020-000', horario: 'Seg. a sex., 8h às 22h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },

  /* ===================== SÃO PAULO — ZONA SUL ===================== */
  { id: 'sp-cambuci-pet-vet-cia', nome: 'Pet Vet & Cia Animal Center', endereco: 'Av. Lacerda Franco, 92', bairro: 'Cambuci', cidade: 'São Paulo', uf: 'SP', cep: '01536-000', horario: 'Seg. a sáb., 8h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-campo-limpo-shopping', nome: 'Shopping Campo Limpo (praça de alimentação)', endereco: 'Estrada do Campo Limpo, 459', bairro: 'Campo Limpo', cidade: 'São Paulo', uf: 'SP', cep: '05777-970', horario: 'Diariamente, durante o horário de funcionamento do shopping', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-chacara-santo-antonio-staypet', nome: 'StayPet', endereco: 'Rua Francisco de Morais, 328', bairro: 'Chácara Santo Antônio', cidade: 'São Paulo', uf: 'SP', cep: '04714-010', horario: 'Somente às terças-feiras', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: 'Recebimento apenas às terças-feiras. Limite de 1 saco de tampinha por pessoa.' },
  { id: 'sp-indianopolis-vet-medicina-veterinaria-avancada', nome: 'VET - Medicina Veterinária Avançada', endereco: 'Av. Indianópolis, 1788', bairro: 'Indianópolis', cidade: 'São Paulo', uf: 'SP', cep: '04062-002', horario: 'Seg. a sáb., 7h às 16h30', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: 'Limite de 1 saco de tampinha por pessoa.' },
  { id: 'sp-jardim-da-saude-shopping-plaza-sul', nome: 'Shopping Plaza Sul (praça de alimentação P2)', endereco: 'Praça Leonor Kaupa, 100', bairro: 'Jardim da Saúde', cidade: 'São Paulo', uf: 'SP', cep: '04151-100', horario: 'Diariamente, durante o horário de funcionamento do shopping', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-mirandopolis-clinica-rua-das-rosas', nome: 'Clínica Veterinária Rua das Rosas', endereco: 'Rua das Rosas, 582', bairro: 'Mirandópolis', cidade: 'São Paulo', uf: 'SP', cep: '04048-001', horario: 'Seg. a sex., 10h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-santo-amaro-clinica-vet-care-help', nome: 'Clínica Vet Care Help', endereco: 'Rua Coronel Luis Barroso, 106', bairro: 'Santo Amaro', cidade: 'São Paulo', uf: 'SP', cep: '04750-030', horario: 'Seg. a sáb., 10h30 às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-vila-mariana-hospedaria-de-caes', nome: 'Hospedaria de Cães', endereco: 'Rua Artur de Almeida, 175', bairro: 'Vila Mariana', cidade: 'São Paulo', uf: 'SP', cep: '04011-080', horario: 'Seg. a sex., 7h às 18h | Sáb., 8h às 17h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-vila-santa-catarina-centro-fenix', nome: 'Centro de Promoção Social Fênix', endereco: 'Rua Alberto Sampaio, 430', bairro: 'Vila Santa Catarina', cidade: 'São Paulo', uf: 'SP', cep: '04373-030', horario: 'Ter. a sex., 9h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },

  /* ===================== SÃO PAULO — ZONA OESTE ===================== */
  { id: 'sp-barra-funda-instituto-oswaldo-quirino', nome: 'Instituto Educacional Oswaldo Quirino', endereco: 'Rua Brigadeiro Galvão, 540', bairro: 'Barra Funda', cidade: 'São Paulo', uf: 'SP', cep: '01151-000', horario: 'Seg. a sex., 8h às 20h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-pinheiros-restaurante-estela-passoni', nome: 'Restaurante Estela Passoni', endereco: 'Rua Joaquim Antunes, 621', bairro: 'Pinheiros', cidade: 'São Paulo', uf: 'SP', cep: '05415-011', horario: 'Seg. a sex., 9h às 17h | Sáb., 9h às 14h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-pinheiros-loja-novidario', nome: 'Loja Novidário', endereco: 'Rua Costa Carvalho, 113', bairro: 'Pinheiros', cidade: 'São Paulo', uf: 'SP', cep: '05429-130', horario: 'Seg. a sex., 10h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: 'Comercializa objetos feitos com tampinhas e outros recicláveis.' },
  { id: 'sp-pinheiros-crie-camisetas-online', nome: 'Crie Camisetas Online', endereco: 'Rua Inácio Pereira da Rocha, 399', bairro: 'Pinheiros', cidade: 'São Paulo', uf: 'SP', cep: '05432-010', horario: 'Seg. a sex., 8h às 17h30 | Sáb., 8h às 11h30', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-vila-madalena-casa-de-cultura-os-capoeira', nome: 'Casa de Cultura Os Capoeira', endereco: 'Rua Belmiro Braga, 186', bairro: 'Vila Madalena', cidade: 'São Paulo', uf: 'SP', cep: '05432-020', horario: 'Seg. a qui., 17h às 22h | Sáb., 11h às 15h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-vila-madalena-uniformeasy', nome: 'UniformEasy', endereco: 'Rua Fradique Coutinho, 1171', bairro: 'Vila Madalena', cidade: 'São Paulo', uf: 'SP', cep: '05416-011', horario: 'Seg. a sex., 9h30 às 17h30 | Sáb., 9h30 às 13h30', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },

  /* ===================== SÃO PAULO — ZONA NORTE ===================== */
  { id: 'sp-caninde-shopping-d', nome: 'Shopping D', endereco: 'Avenida Cruzeiro do Sul, 1100', bairro: 'Canindé', cidade: 'São Paulo', uf: 'SP', cep: '03033-020', horario: 'Horário de funcionamento do shopping', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: 'Piso 1: em frente ao Cruzeiro\'s Bar e à Smart Case. Piso 2: em frente à Casa das Alianças.' },
  { id: 'sp-casa-verde-disk-agua', nome: 'Disk Água Casa Verde', endereco: 'Rua Carandaí, 51', bairro: 'Casa Verde', cidade: 'São Paulo', uf: 'SP', cep: '02516-020', horario: 'Seg. a sex., 10h às 14h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-imirim-patinhas-urbanas', nome: 'Patinhas Urbanas', endereco: 'Rua Jorge Valim, 351', bairro: 'Imirim', cidade: 'São Paulo', uf: 'SP', cep: '02536-000', horario: 'Seg. a sex., 10h às 16h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-jardim-japao-mercadao-pet-vila-maria', nome: 'Mercadão Pet Vila Maria', endereco: 'Rua Casa da Moeda, 46', bairro: 'Jd. Japão', cidade: 'São Paulo', uf: 'SP', cep: '02142-060', horario: 'Seg. a sex., 8h30 às 20h | Sáb., 9h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-jardim-pirituba-cantareira-norte-shopping', nome: 'Cantareira Norte Shopping', endereco: 'Av. Raimundo Pereira de Magalhães, 11001', bairro: 'Jd. Pirituba', cidade: 'São Paulo', uf: 'SP', cep: '02984-035', horario: 'Diariamente, durante o horário de funcionamento do shopping', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-parada-inglesa-perpetuare-pet', nome: 'Perpetuare Pet', endereco: 'Rua Vinte e Quatro de Dezembro, 108', bairro: 'Parada Inglesa', cidade: 'São Paulo', uf: 'SP', cep: '02241-050', horario: 'Seg. a sáb., 9h às 17h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-santana-coisa-boa-comidinhas-da-dona-re', nome: 'Coisa Boa! Comidinhas da Dona Rê', endereco: 'Rua Dr. Zuquim, 1460', bairro: 'Santana', cidade: 'São Paulo', uf: 'SP', cep: '02035-022', horario: 'Seg. a sex., 7h30 às 18h | Sáb., 9h às 15h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-tremembe-studio-gi-santos', nome: 'Studio Gi Santos', endereco: 'Rua Mamudh Radh, 158', bairro: 'Tremembé', cidade: 'São Paulo', uf: 'SP', cep: '02372-090', horario: 'Ter. a sáb., 10h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-vila-maria-clinica-veterinaria-vila-maria', nome: 'Clínica Veterinária Vila Maria', endereco: 'Rua Araritaguaba, 1004', bairro: 'Vila Maria', cidade: 'São Paulo', uf: 'SP', cep: '02122-011', horario: 'Seg. a sex., 10h às 17h | Sáb., 10h às 13h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },

  /* ===================== SÃO PAULO — ZONA LESTE ===================== */
  { id: 'sp-agua-rasa-nicolau-imoveis', nome: 'Nicolau Imóveis', endereco: 'Av. Sapopemba, 1593', bairro: 'Água Rasa', cidade: 'São Paulo', uf: 'SP', cep: '03345-001', horario: 'Seg. a sex., 8h30 às 17h30 | Sáb., 8h30 às 12h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-belenzinho-centro-vet-olemkao', nome: 'Centro Veterinário Olemkao', endereco: 'Rua Fernandes Vieira, 57', bairro: 'Belenzinho', cidade: 'São Paulo', uf: 'SP', cep: '03059-023', horario: 'Seg. a sáb., 10h às 17h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-bras-just-denim', nome: 'Just Denim', endereco: 'Rua Xavantes, 704', bairro: 'Brás', cidade: 'São Paulo', uf: 'SP', cep: '03027-000', horario: 'Seg. a qui., 7h30 às 17h30 | Sex., 7h30 às 16h30', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-cangaiba-ecopatas-sede', nome: 'Ecopatas - SEDE (Parque Sabesp Cangaíba)', endereco: 'Av. Cangaíba, 4200', bairro: 'Cangaíba', cidade: 'São Paulo', uf: 'SP', cep: '03712-006', horario: 'Terças, quintas e sábados, 9h30 às 15h30', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: 'Caixa d\'água da Sabesp, portão azul. Único ponto que recebe grandes quantidades.' },
  { id: 'sp-cohab-i-grupo-escoteiro-minuano', nome: '71 Grupo Escoteiro Minuano', endereco: 'Av. Waldemar Tietz, 1154', bairro: 'Cohab I', cidade: 'São Paulo', uf: 'SP', cep: '03589-001', horario: 'Seg. a sáb., 9h às 17h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-cidade-tiradentes-petshop-thatyepel', nome: 'Petshop Thatyepel Centro estético animal', endereco: 'R. Arnaldo Bonaventura, 411 - Sobreloja', bairro: 'Cidade Tiradentes', cidade: 'São Paulo', uf: 'SP', cep: '08470-210', horario: 'Todos os dias, 10h às 16h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-cidade-tiradentes-oticas-queirooz', nome: 'Óticas Queirooz', endereco: 'Rua Cadernos de Viagem, 135', bairro: 'Cidade Tiradentes', cidade: 'São Paulo', uf: 'SP', cep: '08474-170', horario: 'Ter. a sex., 10h às 16h | Sáb., 10h às 13h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-ermelino-show-pet-center', nome: 'Show Pet Center - Loja 1', endereco: 'Rua Shobbe Kumagai, 125', bairro: 'Ermelino Matarazzo', cidade: 'São Paulo', uf: 'SP', cep: '03809-020', horario: 'Seg. a sáb., 8h às 19h | Dom., 8h às 14h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-ermelino-cipromp-sp', nome: 'CIPROMP-SP', endereco: 'Av. São Miguel, 6102 - sala 11', bairro: 'Ermelino Matarazzo', cidade: 'São Paulo', uf: 'SP', cep: '08070-002', horario: 'Ter., qua. e qui., 9h às 13h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-ermelino-uvis', nome: 'UVIS Ermelino Matarazzo', endereco: 'R. Aurivercine Duarte de Oliveira, 50 ou Av. São Miguel, 5977', bairro: 'Ermelino Matarazzo', cidade: 'São Paulo', uf: 'SP', cep: '08070-002', horario: 'Seg. a sex., 8h às 17h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-ermelino-bolha-e-sabao-pet-shop', nome: 'Bolha e sabão Pet Shop', endereco: 'Rua Ovídio Lopes, 422 (antigo 260)', bairro: 'Ermelino Matarazzo', cidade: 'São Paulo', uf: 'SP', cep: '03804-110', horario: 'Ter. a sáb., 9h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-itaim-paulista-imobiliaria-casa-sp', nome: 'Imobiliária CASA SP', endereco: 'Rua Padre Eustáquio, 35', bairro: 'Itaim Paulista', cidade: 'São Paulo', uf: 'SP', cep: '08120-050', horario: 'Seg. a sex., 8h às 17h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-itaquera-amor-cao-e-gato', nome: 'Amor Cão e Gato', endereco: 'Av. Itaquera, 2950', bairro: 'Itaquera', cidade: 'São Paulo', uf: 'SP', cep: '03526-000', horario: 'Seg. a sex., 10h às 17h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-jd-coimbra-vet-17', nome: 'Clínica Veterinária Vet 17', endereco: 'Rua Max Planck, 213', bairro: 'Jd. Coimbra', cidade: 'São Paulo', uf: 'SP', cep: '03693-030', horario: 'Seg. a sex., 12h às 16h | Sáb., 10h às 14h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-jd-panorama-alpha-petz', nome: 'Alpha Petz', endereco: 'Rua Antônio Florencio dos Santos, 112', bairro: 'Jd. Panorama', cidade: 'São Paulo', uf: 'SP', cep: '03245-040', horario: 'Seg. a sáb., 9h às 19h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-jd-popular-caoboy', nome: 'CãoBoy Rações e Produtos', endereco: 'Av. Amador Bueno da Veiga, 4301', bairro: 'Jd. Popular', cidade: 'São Paulo', uf: 'SP', cep: '03653-000', horario: 'Seg. a sex., 10h às 17h | Sáb., 10h às 12h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-mooca-kozonoe-academia', nome: 'Kozonoe Academia', endereco: 'Rua da Mooca, 3654', bairro: 'Moóca', cidade: 'São Paulo', uf: 'SP', cep: '03165-000', horario: 'Seg., qua. e sex., 14h às 21h | Ter. e qui., 8h às 20h | Sáb., 10h às 12h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-parque-paulistano-auqmia-pet-shop', nome: 'auQmia Pet Shop', endereco: 'Rua Monsenhor Lourenço Giordano, 740', bairro: 'Parque Paulistano', cidade: 'São Paulo', uf: 'SP', cep: '08080-330', horario: 'Seg. a sáb., 9h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-parque-sao-lucas-universo-luz', nome: 'Universo Luz Iluminação e Elétrica Ltda.', endereco: 'Av. do Oratório, 2829', bairro: 'Parque São Lucas', cidade: 'São Paulo', uf: 'SP', cep: '03221-100', horario: 'Seg. a sáb., 9h às 17h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-sao-miguel-pet-do-parque', nome: 'Pet do Parque', endereco: 'Rua Pedroso da Silva, 395', bairro: 'São Miguel', cidade: 'São Paulo', uf: 'SP', cep: '08080-040', horario: 'Seg. a sex., 8h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-sao-miguel-familia-da-pesca', nome: 'Loja Família da Pesca', endereco: 'Av. Tenente Laudelino Ferreira do Amaral, 164', bairro: 'São Miguel', cidade: 'São Paulo', uf: 'SP', cep: '08060-000', horario: 'Seg. a sex., 9h às 18h30', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-tatuape-buddie-dog-spa', nome: 'Buddie Dog Spa', endereco: 'Rua Pedro Bellegarde, 124', bairro: 'Tatuapé', cidade: 'São Paulo', uf: 'SP', cep: '03317-080', horario: 'Seg. a sáb., 9h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-tatuape-animal-farma', nome: 'Animal Farma', endereco: 'Rua Tijuco Preto, 423', bairro: 'Tatuapé', cidade: 'São Paulo', uf: 'SP', cep: '03316-000', horario: 'Seg. a sex., 9h às 17h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-vila-aricanduva-reino-animal', nome: 'Reino Animal Pet Shop', endereco: 'Rua Frei de Monte\'Alverne, 442', bairro: 'Vila Aricanduva', cidade: 'São Paulo', uf: 'SP', cep: '03505-030', horario: 'Seg. a sáb., 9h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-vila-carrao-cekerelle-cafe', nome: 'Cekerelle Café', endereco: 'Rua Dr. Jorge Veiga, 67', bairro: 'Vila Carrão', cidade: 'São Paulo', uf: 'SP', cep: '03424-000', horario: 'Seg. a sáb., 11h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-vila-cisper-patricia-oliveira-podologa', nome: 'Patrícia Oliveira Podóloga', endereco: 'Rua Caiçara Rio do Vento, 161', bairro: 'Vila Cisper', cidade: 'São Paulo', uf: 'SP', cep: '03817-000', horario: 'Seg. a sáb., 9h às 17h30', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-vila-cisper-ear-studio', nome: 'E.A.R. Studio Treinamento Funcional', endereco: 'Av. Olavo Egídio de Souza Aranha, 1428', bairro: 'Vila Cisper', cidade: 'São Paulo', uf: 'SP', cep: '03822-000', horario: 'Seg., qua. e sex., 7h às 9h e 15h às 21h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-vila-formosa-paraiso-silvestre', nome: 'Paraíso Silvestre Veterinário', endereco: 'Rua Santa Brígida, 115', bairro: 'Vila Formosa', cidade: 'São Paulo', uf: 'SP', cep: '03356-040', horario: 'Seg. a sex., 14h às 17h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-vila-granada-inphormatika', nome: 'Inphormatika Assistência Técnica', endereco: 'Rua Itinguçu, 479 - Sobreloja', bairro: 'Vila Granada', cidade: 'São Paulo', uf: 'SP', cep: '03658-010', horario: 'Seg. a sex., 10h às 17h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-vila-granada-tudo-de-banho-pet', nome: 'Tudo de banho Pet', endereco: 'Rua Arnaldo João, 206', bairro: 'Vila Granada', cidade: 'São Paulo', uf: 'SP', cep: '03660-000', horario: 'Seg. a sex., 9h30 às 17h30', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-vila-re-camisetas-rapido', nome: 'Camisetas Rápido', endereco: 'Av. Hermilo Alves, 23', bairro: 'Vila Ré', cidade: 'São Paulo', uf: 'SP', cep: '03668-000', horario: 'Seg. a sex., 8h às 17h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  // ATENÇÃO: o CEP do Paula Pets veio incompleto no docx ("03663-00"). Preencha o CEP correto no campo cep abaixo.
  { id: 'sp-vila-re-paula-pets', nome: 'Paula Pets', endereco: 'Rua Nhatumani, 427', bairro: 'Vila Ré', cidade: 'São Paulo', uf: 'SP', cep: '03663-000', horario: 'Ter. a sáb., 9h às 14h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-vila-silvia-amigaozao-pet-shop', nome: 'Amigãozão Pet Shop e Clínica Veterinária', endereco: 'Rua Floresta Azul, 937', bairro: 'Vila Sílvia', cidade: 'São Paulo', uf: 'SP', cep: '03729-010', horario: 'Seg. a sáb., 8h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },

  /* ===================== SÃO PAULO — PENHA ===================== */
  { id: 'sp-penha-decor-colors', nome: 'Decor Colors Penha', endereco: 'Av. Amador Bueno da Veiga, 4455', bairro: 'Penha de França', cidade: 'São Paulo', uf: 'SP', cep: '03653-000', horario: 'Seg. a sex., 8h às 18h | Sáb., 9h às 15h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-penha-love-vet', nome: 'Clínica Veterinária Love.vet', endereco: 'Rua Engenheiro Vitor de Freitas, 18A', bairro: 'Vila São Geraldo', cidade: 'São Paulo', uf: 'SP', cep: '03608-020', horario: 'Seg. a sáb., 9h às 15h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-penha-clube-esportivo', nome: 'Clube Esportivo da Penha', endereco: 'Rua Capitão João Cesário, 354', bairro: 'Penha de França', cidade: 'São Paulo', uf: 'SP', cep: '03603-000', horario: 'Diariamente', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-penha-subprefeitura', nome: 'Subprefeitura Regional Penha', endereco: 'Rua Candapuí, 492', bairro: 'Vila Marieta', cidade: 'São Paulo', uf: 'SP', cep: '03621-000', horario: 'Seg. a sex., 9h às 13h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: 'A/C Cida.' },
  { id: 'sp-penha-estetica-canina-valentin', nome: 'Estética Canina Valentin', endereco: 'Rua Guaiauna, 452', bairro: 'Guaiaúna', cidade: 'São Paulo', uf: 'SP', cep: '03631-000', horario: 'Ter. a sex., 9h30 às 17h | Sáb., 10h30 às 15h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sp-penha-tiesi-auto-pecas', nome: 'Tiesi Auto Peças', endereco: 'Rua José Flávio, 327', bairro: 'Penha de França', cidade: 'São Paulo', uf: 'SP', cep: '03642-000', horario: 'Seg. a sex., 8h às 17h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },

  /* ===================== GUARULHOS ===================== */
  { id: 'guarulhos-itapegica-internacional-shopping', nome: 'Internacional Shopping (praça de alimentação)', endereco: 'Rod. Presidente Dutra, Saída 225', bairro: 'Itapegica', cidade: 'Guarulhos', uf: 'SP', cep: '07034-911', horario: 'Diariamente, durante o horário de funcionamento do shopping', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'guarulhos-ponte-grande-centro-vet', nome: 'Centro Vet. Ponte Grande', endereco: 'Av. Guarulhos, 4.173', bairro: 'Ponte Grande', cidade: 'Guarulhos', uf: 'SP', cep: '07031-001', horario: 'Seg. a sáb., 8h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'guarulhos-ponte-grande-correios', nome: 'Correios', endereco: 'Av. Guarulhos, 4130', bairro: 'Ponte Grande', cidade: 'Guarulhos', uf: 'SP', cep: '07030-001', horario: 'Seg. a sex., 10h às 16h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'guarulhos-vila-das-palmeiras-asa-clinica', nome: 'ASA Clínica Veterinária', endereco: 'Rua Dona Antônia, 1098', bairro: 'Vila das Palmeiras', cidade: 'Guarulhos', uf: 'SP', cep: '07021-000', horario: 'Ter. a qui., 10h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },

  /* ===================== GRANDE SÃO PAULO ===================== */
  { id: 'aruja-mutts-clinica-vet', nome: 'Mutts - Clínica Vet. e Estética Animal', endereco: 'Rua Santo Antonio, 970', bairro: 'Nova Arujá', cidade: 'Arujá', uf: 'SP', cep: '07411-170', horario: 'Seg. a sex., 8h às 17h | Sáb., 8h às 12h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'barueri-bar-baixo-alpha', nome: 'Bar Baixo Alpha', endereco: 'Alameda Rio Negro, 229 (dentro do Posto BR)', bairro: 'Alphaville', cidade: 'Barueri', uf: 'SP', cep: '06454-000', horario: 'Todos os dias, 7h às 22h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'barueri-gabichos-zen-cia', nome: 'Gabichos Zen & Cia', endereco: 'Alameda Araguaia, 272 - Loja 4', bairro: 'Alphaville', cidade: 'Barueri', uf: 'SP', cep: '06455-000', horario: 'Seg. a sex., 7h às 20h | Sáb., 9h às 19h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'cajamar-pet-cao', nome: 'Pet Cão', endereco: 'Avenida das Palmeiras, 607', bairro: 'Portal dos Ipês', cidade: 'Cajamar', uf: 'SP', cep: '07790-890', horario: 'Ter. a sáb., 9h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'campo-limpo-paulista-vetfarmaco', nome: 'VETFARMACO', endereco: 'Rua Sétimo Patelli, 123', bairro: 'Vila Thomazina', cidade: 'Campo Limpo Paulista', uf: 'SP', cep: '13230-015', horario: 'Seg. a sex., 9h às 17h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'embu-das-artes-cia-opa', nome: 'Cia Opa', endereco: 'Rua Iva, 100', bairro: 'Jd. Santo Eduardo', cidade: 'Embu das Artes', uf: 'SP', cep: '06823-160', horario: 'Seg. a sex., 9h às 16h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'itaquaquecetuba-veterinaria-california', nome: 'Veterinária Califórnia', endereco: 'Estrada Pedro da Cunha Albuquerque Lopes, 2484', bairro: 'Jd. Silvestre', cidade: 'Itaquaquecetuba', uf: 'SP', cep: '08584-584', horario: 'Seg. a sex., 8h às 18h | Sáb., 8h às 15h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'maua-clinica-vet-popular-sos-pet', nome: 'Clínica Vet. Popular SOS Pet', endereco: 'Rua Canadá, 76', bairro: 'Parque das Américas', cidade: 'Mauá', uf: 'SP', cep: '09351-170', horario: 'Seg. a sex., 13h às 17h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'osasco-st-flex-borrachas-e-metais', nome: 'ST Flex Borrachas e Metais', endereco: 'Avenida Santo Antonio, 408', bairro: 'Vila Osasco', cidade: 'Osasco', uf: 'SP', cep: '06086-065', horario: 'Seg. a sex., 8h às 17h | Sáb., 8h às 13h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'osasco-banca-padroeira-do-brasil', nome: 'Banca Padroeira do Brasil', endereco: 'Praça Padroeira do Brasil, 204', bairro: 'Jd. Agú', cidade: 'Osasco', uf: 'SP', cep: '06010-090', horario: 'Seg. a sex., 8h às 16h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'santana-de-parnaiba-petland-alphaville', nome: 'Petland Alphaville', endereco: 'Av. Yojiro Takaoka, 4700', bairro: 'Alphaville', cidade: 'Santana de Parnaíba', uf: 'SP', cep: '06541-038', horario: 'Seg. a sáb., 8h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'santana-de-parnaiba-pinkao-pet-center', nome: 'Pinkão Pet Center', endereco: 'Av. Marcos Penteado Ulhoa Rodrigues, 4053, loja 2', bairro: 'Tamboré', cidade: 'Santana de Parnaíba', uf: 'SP', cep: '06543-001', horario: 'Seg. a sex., 9h às 17h | Sáb., 9h às 14h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'taboao-da-serra-shopping-taboao', nome: 'Shopping Taboão', endereco: 'Rod. Regis Bittencourt, 2643', bairro: 'Jd. Helena', cidade: 'Taboão da Serra', uf: 'SP', cep: '06768-200', horario: 'Seg. a sáb., 10h às 22h | Dom. e feriados, 14h às 20h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },

  /* ===================== ABC PAULISTA ===================== */
  { id: 'diadema-shopping-praca-da-moca', nome: 'Shopping Praça da Moça', endereco: 'R. Manoel da Nóbrega, 712', bairro: 'Centro', cidade: 'Diadema', uf: 'SP', cep: '09910-720', horario: 'Diariamente, durante o horário de funcionamento do shopping', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'santo-andre-cini', nome: 'CINI Centro Integrado de Neurologia Infantil', endereco: 'Rua Onze de Junho, 305', bairro: 'Casa Branca', cidade: 'Santo André', uf: 'SP', cep: '09015-520', horario: 'Seg. a qui., 7h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'sao-bernardo-golden-square-shopping', nome: 'Golden Square Shopping', endereco: 'Avenida Kennedy, 700', bairro: 'Jd. do Mar', cidade: 'São Bernardo do Campo', uf: 'SP', cep: '09726-253', horario: 'Diariamente, durante o horário de funcionamento do shopping', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: 'Praças de alimentação. ' },
  { id: 'sao-bernardo-centro-espirita-seara-de-jesus', nome: 'Centro Espírita Seara de Jesus', endereco: 'Rua Votorantim, 415', bairro: 'Rudge Ramos', cidade: 'São Bernardo do Campo', uf: 'SP', cep: '09616-000', horario: 'Seg., 20h às 22h | Qua., 14h às 18h | Sex., 18h às 22h | Sáb., 8h às 12h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },

  /* ===================== INTERIOR / LITORAL ===================== */
  { id: 'ilhabela-ilhabela-republic', nome: 'Ilhabela Republic', endereco: 'Av. Força Expedicionária Brasileira, 276', bairro: 'Santa Tereza', cidade: 'Ilhabela', uf: 'SP', cep: '11635-300', horario: 'Qui. a ter., 9h às 18h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' },
  { id: 'ilhabela-chales', nome: 'Ilhabela Chalés', endereco: 'Av. José Pachedo do Nascimento, 9994', bairro: 'São Pedro', cidade: 'Ilhabela', uf: 'SP', cep: '11641-400', horario: 'Ter. a sex., 8h às 17h', materiais: ['tampinhas', 'lacres', 'nota-fiscal', 'racao', 'casinhas', 'camas', 'cobertores', 'coleiras', 'caixas-transporte', 'vasilhas'], obs: '' }
];