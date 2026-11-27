/* ==========================================================================
   EcoPatas - COORDENADAS DOS PONTOS DE COLETA (so latitude e longitude)

   COMO EDITAR UMA POSICAO
   -----------------------
   Cada linha abaixo e um ponto de js/pontos.js, ligado a ele pelo "id".
   Para mover um ponto, troque apenas os dois numeros da linha dele:

     'id-do-ponto': { lat: -23.5505, lng: -46.6333 }, // nome (so um lembrete)

   - lat = latitude  (no Brasil e negativa)
   - lng = longitude (no Brasil e negativa)
   - Para copiar do Google Maps: botao direito no local > clique nos numeros.
   - Ponto novo? Cadastre os dados em pontos.js e acrescente UMA linha aqui.
   - Ponto sem linha aqui NAO aparece no site (o console avisa qual faltou).
   - Mudou e nada se moveu? Aperte Ctrl+F5 (limpa o cache do navegador). Alem disso,
     refinarPorCep em js/pontos.js precisa estar false, senao o CEP sobrescreve estes numeros.
   - Dica: no console do navegador, ecopatasExportarCoordenadas() devolve
     as posicoes exatas ja descobertas pelo CEP, prontas para colar aqui.
   ========================================================================== */

// Cria a tabela global lida pelo app.js: chave = id do ponto, valor = { lat, lng }.
window.ECOPATAS_COORDENADAS = {

  /* ===================== SÃO PAULO — CENTRO ===================== */
  'sp-aclimacao-costelao-do-boni': { lat: -23.5761, lng: -46.6316 }, // Costelão do Boni
  'sp-bela-vista-playeasy': { lat: -23.5522, lng: -46.6592 }, // Playeasy
  'sp-consolacao-shopping-frei-caneca': { lat: -23.5535, lng: -46.6520 }, // Shopping Frei Caneca
  'sp-liberdade-angry-cat-coffee-shop': { lat: -23.5590, lng: -46.6350 }, // Angry Cat Coffee Shop
  'sp-higienopolis-kahu': { lat: -23.5420, lng: -46.6560 }, // Kahu - O Lar do seu Pet
  'sp-se-instituto-edison': { lat: -23.5517, lng: -46.6329 }, // Instituto Edison

  /* ===================== SÃO PAULO — ZONA SUL ===================== */
  'sp-cambuci-pet-vet-cia': { lat: -23.5680, lng: -46.6180 }, // Pet Vet & Cia Animal Center
  'sp-campo-limpo-shopping': { lat: -23.6460, lng: -46.7580 }, // Shopping Campo Limpo (praça de alimentação)
  'sp-chacara-santo-antonio-staypet': { lat: -23.6330, lng: -46.7090 }, // StayPet
  'sp-indianopolis-vet-medicina-veterinaria-avancada': { lat: -23.6000, lng: -46.6600 }, // VET - Medicina Veterinária Avançada
  'sp-jardim-da-saude-shopping-plaza-sul': { lat: -23.6170, lng: -46.6120 }, // Shopping Plaza Sul (praça de alimentação P2)
  'sp-mirandopolis-clinica-rua-das-rosas': { lat: -23.6140, lng: -46.6420 }, // Clínica Veterinária Rua das Rosas
  'sp-santo-amaro-clinica-vet-care-help': { lat: -23.6540, lng: -46.7090 }, // Clínica Vet Care Help
  'sp-vila-mariana-hospedaria-de-caes': { lat: -23.5890, lng: -46.6350 }, // Hospedaria de Cães
  'sp-vila-santa-catarina-centro-fenix': { lat: -23.6370, lng: -46.6470 }, // Centro de Promoção Social Fênix

  /* ===================== SÃO PAULO — ZONA OESTE ===================== */
  'sp-barra-funda-instituto-oswaldo-quirino': { lat: -23.5270, lng: -46.6650 }, // Instituto Educacional Oswaldo Quirino
  'sp-pinheiros-restaurante-estela-passoni': { lat: -23.5670, lng: -46.6920 }, // Restaurante Estela Passoni
  'sp-pinheiros-loja-novidario': { lat: -23.5670, lng: -46.6920 }, // Loja Novidário
  'sp-pinheiros-crie-camisetas-online': { lat: -23.5670, lng: -46.6920 }, // Crie Camisetas Online
  'sp-vila-madalena-casa-de-cultura-os-capoeira': { lat: -23.5530, lng: -46.6910 }, // Casa de Cultura Os Capoeira
  'sp-vila-madalena-uniformeasy': { lat: -23.5530, lng: -46.6910 }, // UniformEasy

  /* ===================== SÃO PAULO — ZONA NORTE ===================== */
  'sp-caninde-shopping-d': { lat: -23.5170, lng: -46.6240 }, // Shopping D
  'sp-casa-verde-disk-agua': { lat: -23.5100, lng: -46.6590 }, // Disk Água Casa Verde
  'sp-imirim-patinhas-urbanas': { lat: -23.4930, lng: -46.6500 }, // Patinhas Urbanas
  'sp-jardim-japao-mercadao-pet-vila-maria': { lat: -23.4960, lng: -46.5890 }, // Mercadão Pet Vila Maria
  'sp-jardim-pirituba-cantareira-norte-shopping': { lat: -23.4780, lng: -46.7290 }, // Cantareira Norte Shopping
  'sp-parada-inglesa-perpetuare-pet': { lat: -23.4800, lng: -46.6030 }, // Perpetuare Pet
  'sp-santana-coisa-boa-comidinhas-da-dona-re': { lat: -23.5010, lng: -46.6270 }, // Coisa Boa! Comidinhas da Dona Rê
  'sp-tremembe-studio-gi-santos': { lat: -23.4620, lng: -46.6060 }, // Studio Gi Santos
  'sp-vila-maria-clinica-veterinaria-vila-maria': { lat: -23.5130, lng: -46.5870 }, // Clínica Veterinária Vila Maria

  /* ===================== SÃO PAULO — ZONA LESTE ===================== */
  'sp-agua-rasa-nicolau-imoveis': { lat: -23.56, lng: -46.57 }, // Nicolau Imóveis
  'sp-belenzinho-centro-vet-olemkao': { lat: -23.543, lng: -46.595 }, // Centro Veterinário Olemkao
  'sp-bras-just-denim': { lat: -23.544, lng: -46.617 }, // Just Denim
  'sp-cangaiba-ecopatas-sede': { lat: -23.508, lng: -46.533 }, // Ecopatas - SEDE (Parque Sabesp Cangaíba)
  'sp-cohab-i-grupo-escoteiro-minuano': { lat: -23.565, lng: -46.495 }, // 71 Grupo Escoteiro Minuano
  'sp-cidade-tiradentes-petshop-thatyepel': { lat: -23.585, lng: -46.4 }, // Petshop Thatyepel Centro estético animal
  'sp-cidade-tiradentes-oticas-queirooz': { lat: -23.587, lng: -46.405 }, // Óticas Queirooz
  'sp-ermelino-show-pet-center': { lat: -23.487, lng: -46.479 }, // Show Pet Center - Loja 1
  'sp-ermelino-cipromp-sp': { lat: -23.496, lng: -46.445 }, // CIPROMP-SP
  'sp-ermelino-uvis': { lat: -23.496, lng: -46.445 }, // UVIS Ermelino Matarazzo
  'sp-ermelino-bolha-e-sabao-pet-shop': { lat: -23.49, lng: -46.48 }, // Bolha e sabão Pet Shop
  'sp-itaim-paulista-imobiliaria-casa-sp': { lat: -23.493, lng: -46.398 }, // Imobiliária CASA SP
  'sp-itaquera-amor-cao-e-gato': { lat: -23.54, lng: -46.47 }, // Amor Cão e Gato
  'sp-jd-coimbra-vet-17': { lat: -23.515, lng: -46.498 }, // Clínica Veterinária Vet 17
  'sp-jd-panorama-alpha-petz': { lat: -23.59, lng: -46.545 }, // Alpha Petz
  'sp-jd-popular-caoboy': { lat: -23.525, lng: -46.535 }, // CãoBoy Rações e Produtos
  'sp-mooca-kozonoe-academia': { lat: -23.559, lng: -46.597 }, // Kozonoe Academia
  'sp-parque-paulistano-auqmia-pet-shop': { lat: -23.502, lng: -46.425 }, // auQmia Pet Shop
  'sp-parque-sao-lucas-universo-luz': { lat: -23.58, lng: -46.54 }, // Universo Luz Iluminação e Elétrica Ltda.
  'sp-sao-miguel-pet-do-parque': { lat: -23.5, lng: -46.44 }, // Pet do Parque
  'sp-sao-miguel-familia-da-pesca': { lat: -23.501, lng: -46.444 }, // Loja Família da Pesca
  'sp-tatuape-buddie-dog-spa': { lat: -23.54, lng: -46.576 }, // Buddie Dog Spa
  'sp-tatuape-animal-farma': { lat: -23.538, lng: -46.57 }, // Animal Farma
  'sp-vila-aricanduva-reino-animal': { lat: -23.57, lng: -46.515 }, // Reino Animal Pet Shop
  'sp-vila-carrao-cekerelle-cafe': { lat: -23.555, lng: -46.54 }, // Cekerelle Café
  'sp-vila-cisper-patricia-oliveira-podologa': { lat: -23.585, lng: -46.485 }, // Patrícia Oliveira Podóloga
  'sp-vila-cisper-ear-studio': { lat: -23.585, lng: -46.485 }, // E.A.R. Studio Treinamento Funcional
  'sp-vila-formosa-paraiso-silvestre': { lat: -23.56, lng: -46.555 }, // Paraíso Silvestre Veterinário
  'sp-vila-granada-inphormatika': { lat: -23.53, lng: -46.495 }, // Inphormatika Assistência Técnica
  'sp-vila-granada-tudo-de-banho-pet': { lat: -23.53, lng: -46.495 }, // Tudo de banho Pet
  'sp-vila-re-camisetas-rapido': { lat: -23.528, lng: -46.505 }, // Camisetas Rápido
  'sp-vila-re-paula-pets': { lat: -23.528, lng: -46.505 }, // Paula Pets
  'sp-vila-silvia-amigaozao-pet-shop': { lat: -23.545, lng: -46.505 }, // Amigãozão Pet Shop e Clínica Veterinária

  /* ===================== SÃO PAULO — PENHA ===================== */
  'sp-penha-decor-colors': { lat: -23.525, lng: -46.535 }, // Decor Colors Penha
  'sp-penha-love-vet': { lat: -23.528, lng: -46.53 }, // Clínica Veterinária Love.vet
  'sp-penha-clube-esportivo': { lat: -23.524, lng: -46.54 }, // Clube Esportivo da Penha
  'sp-penha-subprefeitura': { lat: -23.527, lng: -46.527 }, // Subprefeitura Regional Penha
  'sp-penha-estetica-canina-valentin': { lat: -23.532, lng: -46.512 }, // Estética Canina Valentin
  'sp-penha-tiesi-auto-pecas': { lat: -23.52, lng: -46.51 }, // Tiesi Auto Peças

  /* ===================== GUARULHOS ===================== */
  'guarulhos-itapegica-internacional-shopping': { lat: -23.4490, lng: -46.5330 }, // Internacional Shopping (praça de alimentação)
  'guarulhos-ponte-grande-centro-vet': { lat: -23.4720, lng: -46.5260 }, // Centro Vet. Ponte Grande
  'guarulhos-ponte-grande-correios': { lat: -23.4720, lng: -46.5260 }, // Correios
  'guarulhos-vila-das-palmeiras-asa-clinica': { lat: -23.4560, lng: -46.5420 }, // ASA Clínica Veterinária

  /* ===================== GRANDE SÃO PAULO ===================== */
  'aruja-mutts-clinica-vet': { lat: -23.3960, lng: -46.3200 }, // Mutts - Clínica Vet. e Estética Animal
  'barueri-bar-baixo-alpha': { lat: -23.5000, lng: -46.8470 }, // Bar Baixo Alpha
  'barueri-gabichos-zen-cia': { lat: -23.5000, lng: -46.8470 }, // Gabichos Zen & Cia
  'cajamar-pet-cao': { lat: -23.3550, lng: -46.8780 }, // Pet Cão
  'campo-limpo-paulista-vetfarmaco': { lat: -23.2070, lng: -46.7880 }, // VETFARMACO
  'embu-das-artes-cia-opa': { lat: -23.6490, lng: -46.8520 }, // Cia Opa
  'itaquaquecetuba-veterinaria-california': { lat: -23.4860, lng: -46.3480 }, // Veterinária Califórnia
  'maua-clinica-vet-popular-sos-pet': { lat: -23.6670, lng: -46.4610 }, // Clínica Vet. Popular SOS Pet
  'osasco-st-flex-borrachas-e-metais': { lat: -23.5320, lng: -46.7920 }, // ST Flex Borrachas e Metais
  'osasco-banca-padroeira-do-brasil': { lat: -23.5130, lng: -46.7860 }, // Banca Padroeira do Brasil
  'santana-de-parnaiba-petland-alphaville': { lat: -23.4880, lng: -46.8380 }, // Petland Alphaville
  'santana-de-parnaiba-pinkao-pet-center': { lat: -23.5040, lng: -46.8330 }, // Pinkão Pet Center
  'taboao-da-serra-shopping-taboao': { lat: -23.6150, lng: -46.7770 }, // Shopping Taboão

  /* ===================== ABC PAULISTA ===================== */
  'diadema-shopping-praca-da-moca': { lat: -23.6860, lng: -46.6230 }, // Shopping Praça da Moça
  'santo-andre-cini': { lat: -23.6900, lng: -46.5100 }, // CINI Centro Integrado de Neurologia Infantil
  'sao-bernardo-golden-square-shopping': { lat: -23.7120, lng: -46.5580 }, // Golden Square Shopping
  'sao-bernardo-centro-espirita-seara-de-jesus': { lat: -23.6600, lng: -46.5700 }, // Centro Espírita Seara de Jesus

  /* ===================== INTERIOR / LITORAL ===================== */
  'ilhabela-ilhabela-republic': { lat: -23.7900, lng: -45.3620 }, // Ilhabela Republic
  'ilhabela-chales': { lat: -23.7950, lng: -45.4020 } // Ilhabela Chalés
};