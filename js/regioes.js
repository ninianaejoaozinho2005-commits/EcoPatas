/* ==========================================================================
   EcoPatas - REGIOES DO MAPA REDONDO (o mapa do topo da pagina)

   Este mapa e DIFERENTE do mapa dos resultados:
   - Mapa dos resultados  -> usa os PONTOS DE COLETA (js/pontos.js + js/coordenadas.js)
   - Mapa redondo do topo -> usa as REGIOES deste arquivo (so uma visao geral do estado)
   Os dois usam o mesmo Google Maps e a mesma chave, mas cada um tem a sua propria lista.

   COMO EDITAR UMA REGIAO
   ----------------------
   Cada linha abaixo e uma regiao. Para mover o marcador, troque so lat e lng:

     { id: 'campinas', nome: 'Campinas', lat: -22.9099, lng: -47.0626, descricao: 'texto do balao' },

   - id        : texto unico, sem espacos (serve so para organizar)
   - nome      : titulo que aparece no balao ao clicar no marcador
   - lat / lng : posicao do marcador (no Brasil, os dois sao negativos)
   - descricao : frase curta que aparece abaixo do nome (pode ser '')
   Para remover uma regiao, apague a linha. Para criar, copie uma linha e mude os valores.

   ATENCAO: as regioes abaixo sao um EXEMPLO de divisao do estado. Ajuste os nomes e os
   textos para as regioes que a EcoPatas realmente atende.
   ========================================================================== */

// Cria a lista global lida pelo app.js (se esta linha faltar, o mapa redondo fica sem marcadores).
window.ECOPATAS_REGIOES = [
  // ---- Regiao metropolitana de Sao Paulo ----
  { id: 'capital', nome: 'Capital', lat: -23.5505, lng: -46.6333, descricao: 'Cidade de São Paulo e região central.' }, // marcador da capital
  { id: 'grande-sp-norte', nome: 'Grande SP — Norte', lat: -23.4543, lng: -46.5333, descricao: 'Guarulhos, Arujá e Itaquaquecetuba.' }, // zona norte/leste da Grande SP
  { id: 'grande-sp-oeste', nome: 'Grande SP — Oeste', lat: -23.5329, lng: -46.7917, descricao: 'Osasco, Barueri e Santana de Parnaíba.' }, // zona oeste da Grande SP
  { id: 'abc', nome: 'ABC Paulista', lat: -23.6639, lng: -46.5383, descricao: 'Santo André, São Bernardo e Diadema.' }, // região do ABC

  // ---- Litoral ----
  { id: 'baixada-santista', nome: 'Baixada Santista', lat: -23.9608, lng: -46.3336, descricao: 'Santos, Guarujá e São Vicente.' }, // litoral sul
  { id: 'litoral-norte', nome: 'Litoral Norte', lat: -23.6203, lng: -45.4131, descricao: 'Caraguatatuba, Ilhabela e Ubatuba.' }, // litoral norte
  { id: 'vale-do-ribeira', nome: 'Vale do Ribeira', lat: -24.4979, lng: -47.8446, descricao: 'Registro e cidades do entorno.' }, // extremo sul do estado

  // ---- Interior ----
  { id: 'vale-do-paraiba', nome: 'Vale do Paraíba', lat: -23.2237, lng: -45.9009, descricao: 'São José dos Campos e Taubaté.' }, // leste do estado
  { id: 'campinas', nome: 'Campinas', lat: -22.9099, lng: -47.0626, descricao: 'Campinas e região metropolitana.' }, // interior próximo da capital
  { id: 'piracicaba', nome: 'Piracicaba', lat: -22.7253, lng: -47.6492, descricao: 'Piracicaba e entorno.' }, // centro-leste
  { id: 'sorocaba', nome: 'Sorocaba', lat: -23.5015, lng: -47.4526, descricao: 'Sorocaba e região.' }, // sudoeste da capital
  { id: 'bauru', nome: 'Bauru', lat: -22.3246, lng: -49.0871, descricao: 'Bauru e região central do estado.' }, // centro do estado
  { id: 'araraquara', nome: 'Araraquara', lat: -21.7845, lng: -48.1780, descricao: 'Araraquara e São Carlos.' }, // centro-norte
  { id: 'ribeirao-preto', nome: 'Ribeirão Preto', lat: -21.1775, lng: -47.8103, descricao: 'Ribeirão Preto e região.' }, // nordeste do estado
  { id: 'rio-preto', nome: 'São José do Rio Preto', lat: -20.8113, lng: -49.3758, descricao: 'Rio Preto e noroeste paulista.' }, // noroeste do estado
  { id: 'presidente-prudente', nome: 'Presidente Prudente', lat: -22.1256, lng: -51.3889, descricao: 'Presidente Prudente e Pontal do Paranapanema.' } // extremo oeste do estado
]; // fecha a lista de regiões
