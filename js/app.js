/* ==========================================================================
   EcoPatas - logica da tel
   --------------------------------------------------------------------------
   Fluxo: CEP -> endereco + coordenadas aproximadas (BrasilAPI / ViaCEP +
   Nominatim) -> distancia em linha reta (Haversine) -> ponto mais proximo ->
   desenho no mapa (Leaflet) e lista ordenada.

   Todo o calculo acontece no navegador: nada e enviado para servidores do
   projeto, apenas consultas publicas de CEP e geocodificacao.

   NOVO: os pontos podem vir de uma planilha online (Google Planilhas), lida por
   js/planilha.js e atualizada em tempo real. Veja o LEIA-ME.md.
   ========================================================================== */
// Começa aqui uma "função que se executa sozinha" (em inglês, IIFE): tudo o que
// for criado dentro dela fica privado, sem vazar para o resto da página.
(function () {
  // Liga o "modo estrito": erros silenciosos (como usar variável não declarada) passam a dar erro.
  'use strict';

  // ------------------------------------------------------------------------
  // VALORES PADRÃO DE CONFIGURAÇÃO
  // ------------------------------------------------------------------------

  // Objeto com a configuração "de fábrica". Se você não definir algo em pontos.js, o valor daqui é usado.
  var PADRAO = {
    // Nome da marca, guardado para textos internos.
    marca: 'EcoPatas',
    // REMOVIDO: o e-mail do botão "Quero cadastrar um ponto" (a seção de cadastro deixou de existir).
    // E-mail técnico exigido pela política de uso do serviço Nominatim (OpenStreetMap).
    contatoTecnico: 'contato@exemplo.com.br',
    // Distância máxima, em quilômetros, para um ponto ainda ser considerado viável.
    raioKm: 60,
    // Quantos pontos aparecem na lista e no mapa, do mais perto ao mais longe.
    limitePontos: 8,
    // Tamanho, em metros, do círculo que representa a imprecisão do CEP informado.
    raioIncertezaCepMetros: 700,
    // CORREÇÃO DO "ERRO DE CONEXÃO": estes 3 endereços tinham sumido da configuração, mas as funções de
    // consulta de CEP (mais abaixo) continuavam usando eles. Sem o endereço, o pedido ia para "undefined..." e falhava.
    // BrasilAPI: devolve o endereço do CEP e, na maioria dos casos, também as coordenadas.
    apiBrasilApi: 'https://brasilapi.com.br/api/cep/v2/',
    // ViaCEP: 2ª opção, devolve só o endereço (as coordenadas vêm do Nominatim).
    apiViaCep: 'https://viacep.com.br/ws/',
    // Nominatim (OpenStreetMap): converte endereço escrito em coordenadas.
    apiNominatim: 'https://nominatim.openstreetmap.org/',
    // NOVO: link da planilha publicada (CSV). Vazio = o site usa os pontos de js/pontos.js. Veja o LEIA-ME.
    planilhaUrl: '',
    // NOVO: de quantos em quantos minutos o site confere se a planilha mudou (enquanto a aba está aberta).
    planilhaAtualizaMin: 2,
    // OpenCEP: 3ª opção de consulta de CEP (só entra se as duas primeiras falharem).
    apiOpenCEP: 'https://opencep.com/v1/',
    // CEP Lite: alternativa para consulta de CEP.
    apiCepLite: 'https://ceplite.com.br/',
    // Geoapify: conversão de endereços em coordenadas.
    apiGeoapify: 'https://api.geoapify.com/v1/geocode/search',
    // Google: alternativa para geocodificação.
    apiGoogleGeocoding: 'https://maps.googleapis.com/maps/api/geocode/json',

    // ATENÇÃO: deixe false. Este é o modo ANTIGO (usa a coordenada pronta da BrasilAPI, sem conferir a cidade). Use posicionarPelaCep (abaixo).
    refinarPorCep: false,

    // NOVO: true = TODOS os pontos (inclusive os antigos, de js/coordenadas.js) são posicionados pelo CEP, do mesmo jeito que os pontos novos
    // da planilha, sempre dentro da cidade do CEP. Enquanto o CEP não é resolvido, vale a posição de js/coordenadas.js (só como reserva).
    // false = comportamento antigo: a posição de js/coordenadas.js manda.
    posicionarPelaCep: true,

    modoDemonstracao: true
  // Fecha o objeto PADRAO.
  };

  // Mescla três fontes de configuração: os valores PADRAO e depois o que você escreveu em pontos.js (o seu vence).
  var CFG = Object.assign({}, PADRAO, window.ECOPATAS_CONFIG || {});
  // Lê a lista de materiais aceitos (é ela que gera os filtros de material da tela).
  var MATERIAIS = Array.isArray(window.ECOPATAS_MATERIAIS) ? window.ECOPATAS_MATERIAIS : [];
  // NOVO: lista só com os "id" dos materiais válidos (os de js/materiais.js).
  var IDS_VALIDOS = MATERIAIS.map(function (mat) { return mat.id; });
  // NOVO: tabela de coordenadas (js/coordenadas.js): chave = id do ponto, valor = { lat, lng }. Se faltar o arquivo, vira objeto vazio.
  var COORDENADAS = window.ECOPATAS_COORDENADAS || {};

  // ------------------------------------------------------------------------
  // NOVO: PONTOS VINDOS DA PLANILHA ONLINE (Google Planilhas)
  // ------------------------------------------------------------------------

  // Leitor da planilha (js/planilha.js). Se esse arquivo não carregar, vale null e o site usa js/pontos.js como antes.
  var PLANILHA = window.EcoPatasPlanilha || null;
  // Nome com que a última planilha baixada fica guardada no navegador (abre o site já com os dados certos, sem esperar a internet).
  var CHAVE_CACHE_PLANILHA = 'ecopatas_planilha_csv_v1';
  // Nome com que as posições descobertas (endereço -> latitude/longitude) ficam guardadas no navegador.
  // MUDANÇA: v2 -> v3 para o navegador esquecer posições erradas guardadas antes (ex.: ponto da Penha parando em Guarulhos).
  var CHAVE_CACHE_COORDS = 'ecopatas_coords_pontos_v4'; // CORRECAO: v3 -> v4 descarta o cache antigo de todos os visitantes
  // Se a busca da posição de um endereço falhar, só tenta de novo depois de 24 horas (evita insistir à toa).
  var TENTAR_DE_NOVO_MS = 24 * 60 * 60 * 1000;
  // Caixa (retângulo) do estado de São Paulo: posições fora dela são descartadas por parecerem erradas.
  var CAIXA_SP = { latMin: -25.4, latMax: -19.7, lngMin: -53.2, lngMax: -44.1 };
  // NOVO: de quantos em quantos pontos posicionados a tela é atualizada durante o trabalho em segundo plano (evita redesenhar o mapa toda hora).
  var ATUALIZAR_TELA_A_CADA = 25;
  // NOVO: js/coordenadas.js já foi gerado a partir dos CEPs? (o comando ecopatasExportarCoordenadas() escreve esta marca no arquivo).
  // Se sim, as posições dele são confiáveis e o site NÃO precisa consultar os CEPs desses pontos de novo.
  var COORDENADAS_SAO_DO_CEP = window.ECOPATAS_COORDENADAS_ORIGEM === 'cep';

  // Lê algo guardado no navegador (devolve "padrao" se não existir ou se o navegador bloquear).
  function lerStorage(chave, padrao) {
    // try/catch: alguns navegadores (modo privado) não deixam usar o armazenamento; aí seguimos sem ele.
    try { var bruto = localStorage.getItem(chave); return bruto ? JSON.parse(bruto) : padrao; } catch (e) { return padrao; }
  // Fecha lerStorage.
  }
  // Guarda algo no navegador (se não der, o site continua funcionando, só sem guardar).
  function gravarStorage(chave, valor) {
    try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* sem armazenamento: ignora */ }
  // Fecha gravarStorage.
  }

  // SEMENTE: posições de js/coordenadas.js, indexadas por CEP + endereço.
  // MUDANÇA: agora é só a RESERVA: os pontos antigos aparecem logo com ela, e depois são movidos para a posição achada pelo CEP.
  var SEMENTE = (function () {
    // Tabela vazia para preencher.
    var tabela = {};
    // Sem o leitor da planilha não há como montar a chave: devolve vazio.
    if (!PLANILHA) return tabela;
    // Para cada ponto cadastrado em js/pontos.js...
    (Array.isArray(window.ECOPATAS_PONTOS) ? window.ECOPATAS_PONTOS : []).forEach(function (p) {
      // ...pega a posição dele em js/coordenadas.js (pelo id).
      var c = COORDENADAS[p.id];
      // Se existir, guarda com a chave "CEP + endereço".
      if (c && isFinite(c.lat) && isFinite(c.lng)) tabela[PLANILHA.chaveDoPonto(p)] = { lat: c.lat, lng: c.lng };
    // Fecha o forEach.
    });
    // Entrega a tabela pronta.
    return tabela;
  // Fecha e executa a função da semente.
  })();

  // Completa a latitude/longitude dos pontos usando o que já se sabe (sem internet). Ordem de prioridade:
  //   1) posição digitada na planilha  2) posição achada pelo CEP e guardada no navegador  3) reserva de js/coordenadas.js.
  // (Com posicionarPelaCep: false, as posições 2 e 3 trocam de lugar: coordenadas.js manda.)
  function aplicarCoordenadasLocais(lista) {
    // Lê as posições que o site já descobriu em visitas anteriores.
    var cache = lerStorage(CHAVE_CACHE_COORDS, {});
    // Devolve uma cópia de cada ponto, já com lat/lng quando possível.
    return lista.map(function (p) {
      // Já tem posição (digitada na planilha ou vinda de pontos.js)? Mantém.
      if (isFinite(p.lat) && isFinite(p.lng)) return p;
      // Sem leitor da planilha não há chave: segue sem posição.
      if (!PLANILHA) return p;
      // Chave deste ponto = CEP + endereço.
      var chave = PLANILHA.chaveDoPonto(p);
      // Posição já achada pelo CEP em visitas anteriores (null se ainda não houver).
      var pelaCep = cache[chave] && cache[chave].lat != null ? cache[chave] : null;
      // MUDANÇA: o CEP vem primeiro e a reserva de coordenadas.js só entra se o CEP ainda não foi resolvido (ou se posicionarPelaCep estiver desligado).
      var achada = CFG.posicionarPelaCep ? ((COORDENADAS_SAO_DO_CEP && SEMENTE[chave]) ? SEMENTE[chave] : (pelaCep || SEMENTE[chave])) : (SEMENTE[chave] || pelaCep); // CORRECAO: se coordenadas.js foi gerado pelos CEPs (marca 'cep'), ele manda e vence o cache velho do navegador
      // Se achou, devolve o ponto com a posição; se não, devolve como estava.
      return achada ? Object.assign({}, p, { lat: achada.lat, lng: achada.lng }) : p;
    // Fecha o map.
    });
  // Fecha aplicarCoordenadasLocais.
  }

  // Escolhe de onde vêm os pontos ao abrir o site:
  // a última planilha guardada no navegador (se houver link da planilha) ou, senão, js/pontos.js.
  function listaInicial() {
    // Só tenta a planilha se o leitor existe e há link configurado.
    if (PLANILHA && CFG.planilhaUrl) {
      // Lê a última planilha guardada.
      var guardado = lerStorage(CHAVE_CACHE_PLANILHA, null);
      // Se existe, tenta converter (try/catch: um dado antigo estragado não pode derrubar o site).
      if (guardado && guardado.texto) {
        try {
          var lista = PLANILHA.converter(guardado.texto, MATERIAIS);
          if (lista.length) return aplicarCoordenadasLocais(lista);
        } catch (e) { /* cache estragado: ignora e usa pontos.js */ }
      // Fecha o if do guardado.
      }
    // Fecha o if da planilha.
    }
    // Plano B: os pontos escritos em js/pontos.js (já com as posições que o CEP achou em visitas anteriores, se houver).
    return Array.isArray(window.ECOPATAS_PONTOS) ? aplicarCoordenadasLocais(window.ECOPATAS_PONTOS) : window.ECOPATAS_PONTOS;
  // Fecha listaInicial.
  }

  // MUDANÇA: a limpeza dos pontos virou uma função (prepararPontos) para poder ser repetida sempre que a planilha mudar.
  // Recebe a lista "crua" e devolve só os pontos válidos, já com posição e materiais conferidos.
  function prepararPontos(listaBruta) {
    // Se vier algo que não é lista, trata como lista vazia (o site não quebra).
    return (Array.isArray(listaBruta) ? listaBruta : []).map(function (ponto) {
      // NOVO: procura a linha de coordenadas deste ponto pelo id (se não achar, usa objeto vazio).
      var coord = COORDENADAS[ponto.id] || {};
      // Copia o ponto (para não mexer no original), acrescenta lat/lng e troca só o campo "materiais".
      return Object.assign({}, ponto, {
        // MUDANÇA: a latitude que já veio no próprio ponto (digitada na planilha ou achada pelo CEP) manda; só sem ela vale a de coordenadas.js.
        lat: typeof ponto.lat === 'number' && isFinite(ponto.lat) ? ponto.lat : coord.lat,
        // MUDANÇA: longitude, com a mesma regra da latitude.
        lng: typeof ponto.lng === 'number' && isFinite(ponto.lng) ? ponto.lng : coord.lng,
        // filter mantém apenas os ids que aparecem em IDS_VALIDOS (indexOf diferente de -1).
        materiais: (ponto.materiais || []).filter(function (id) { return IDS_VALIDOS.indexOf(id) !== -1; })
      // Fecha o objeto com o campo novo.
      });
    // NOVO: descarta pontos sem coordenada válida (evita erro nas contas de distância e no mapa).
    }).filter(function (ponto) {
      // NOVO: um ponto só vale se lat e lng forem números finitos.
      var ok = isFinite(ponto.lat) && isFinite(ponto.lng) && ponto.lat !== null && ponto.lng !== null;
      // NOVO: avisa no console qual ponto ficou sem posição (pode estar só aguardando a busca automática pelo CEP).
      if (!ok && window.console) console.warn('EcoPatas: ponto ainda sem posição no mapa ->', ponto.nome || ponto.id);
      // NOVO: devolve true (mantém) ou false (descarta) o ponto.
      return ok;
    // Fecha o filtro de pontos válidos.
    });
  // Fecha prepararPontos.
  }

  // Lista de pontos em uso AGORA. É "var" (e não fixa) porque troca sozinha quando a planilha muda.
  var PONTOS = prepararPontos(listaInicial());

  // Chave da API do Google Maps (fornecida por você). É ela que habilita o mapa dos pontos.
  var CHAVE_GOOGLE_MAPS = 'AIzaSyA3MOQzJGJizX-gfOvHDndy-Us9UlQ9His';

  // Promessa que resolve quando a API do Google Maps terminar de carregar.
  // O script é carregado de forma assíncrona no HTML (callback __epMapsCarregado).
  var mapaCarregando = new Promise(function (resolver) {
    window.__epMapsCarregado = function () {
      resolver(window.google && window.google.maps ? window.google.maps : null);
    };
    // Caso a API já esteja disponível, resolve imediatamente.
    if (window.google && window.google.maps) resolver(window.google.maps);
  });

  // Crédito exibido embaixo do mapa.
  var ATRIBUICAO_MAPA = 'Mapas © <a href="https://www.google.com/maps" target="_blank" rel="noopener">Google Maps</a>';

  // ------------------------------------------------------------------------
  // MAPA DO ESTADO DE SÃO PAULO (a "régua" do desenho feito no index.html)
  // ------------------------------------------------------------------------

  // O contorno do estado que aparece na página foi desenhado num sistema de
  // coordenadas próprio (o viewBox "0 0 640 429"). Os números abaixo são a
  // régua dessa projeção: eles transformam latitude/longitude reais em pontos
  // x/y dentro do desenho, para o pino laranja cair no lugar certo do mapa.
  var MAPA_ESTADO = {
    // Longitude do ponto mais a oeste de São Paulo (é o x = 0 do desenho).
    lonOeste: -53.1052,
    // Latitude do ponto mais ao norte de São Paulo (é o y = 0 do desenho).
    latNorte: -19.7862,
    // Quantos pixels do desenho vale um grau de longitude (já com a correção
    // do "achatamento" do planeta na latitude média do estado).
    escalaX: 71.59157,
    // Quantos pixels do desenho vale um grau de latitude.
    escalaY: 77.516831,
    // Tamanho do desenho, igual ao declarado no viewBox do index.html.
    largura: 640,
    altura: 429
  };

  // Converte latitude/longitude reais em um ponto x/y do desenho do estado.
  function pontoNoEstado(lat, lng) {
    return {
      // Quanto mais a leste (longitude maior), mais para a direita do desenho.
      x: (lng - MAPA_ESTADO.lonOeste) * MAPA_ESTADO.escalaX,
      // Quanto mais ao sul (latitude menor), mais para baixo do desenho.
      y: (MAPA_ESTADO.latNorte - lat) * MAPA_ESTADO.escalaY
    };
  }

  // Tira do endereço completo apenas o nome da cidade.
  // Ex.: "Praça da República, República, São Paulo - SP" devolve "São Paulo".
  function nomeDaCidade(endereco) {
    // Separa o endereço pelas vírgulas e percorre os pedaços de trás para
    // frente, porque a cidade costuma ser um dos últimos itens.
    var pedacos = (endereco || '').split(',');
    for (var i = pedacos.length - 1; i >= 0; i--) {
      // "São Paulo - SP" vira "São Paulo" (corta a sigla do estado).
      var parte = pedacos[i].split(' - ')[0].trim();
      // Ignora pedaços vazios, o "Brasil" do fim e siglas de 2 letras (UF).
      if (parte && parte.toLowerCase() !== 'brasil' && !/^[A-Z]{2}$/.test(parte)) {
        return parte;
      }
    }
    // Se nada com cara de cidade foi encontrado, devolve vazio (a tela usa um texto padrão).
    return '';
  }

  // ------------------------------------------------------------------------
  // ATALHOS PARA OS ELEMENTOS DA PÁGINA
  // ------------------------------------------------------------------------

  // Aqui guardamos "apelidos" para os pedaços do HTML que vamos manipular.
  // Em vez de escrever document.getElementById('campo-cep') toda hora, escrevemos el.input.
  var el = {
    // O formulário inteiro da busca (a caixa que envolve o campo e o botão).
    form: document.getElementById('form-cep'),
    // O campo de texto onde a pessoa digita o CEP.
    input: document.getElementById('campo-cep'),
    // A moldura arredondada em volta do campo: é ela que fica com a borda vermelha quando o CEP é inválido.
    campo: document.querySelector('.cep-field'),
    // A linha de texto que mostra mensagens ("Localizando...", "CEP não encontrado").
    feedback: document.getElementById('cep-feedback'),
    // O botão "Buscar ponto".
    btnBuscar: document.getElementById('btn-buscar'),
    // O botão "Usar minha localização atual".
    btnGeo: document.getElementById('btn-geo'),
    // A seção inteira de resultados (nasce escondida pelo atributo hidden).
    resultado: document.getElementById('resultado'),
    // O parágrafo de resumo exibido acima dos resultados.
    resumo: document.getElementById('resultado-resumo'),
    // O cartão destacado com o ponto de coleta mais próximo.
    destaque: document.getElementById('card-destaque'),
    // A caixa onde o mapa do Leaflet é desenhado.
    mapa: document.getElementById('mapa'),
    // NOVO: a caixa redonda do hero, onde o mapa básico é desenhado.
    mapaHero: document.getElementById('mapa-hero'),
    // A lista com todos os pontos encontrados.
    lista: document.getElementById('lista-pontos'),
    // O aviso "nenhum ponto desta busca aceita o material selecionado".
    listaVazia: document.getElementById('lista-vazia'),
    // A faixa de botões de filtro (Todos, Óleo de cozinha, Pilhas...).
    filtros: document.getElementById('filtros'),
    // NOVO: a frase embaixo dos botões que diz qual filtro está ligado e quantos pontos sobraram.
    filtroStatus: document.getElementById('filtro-status'),
    // A lista de materiais dentro da seção "Impacto".
    materiaisResumo: document.getElementById('materiais-resumo'),
    // O ano que aparece no rodapé (preenchido automaticamente pelo JavaScript).
    ano: document.getElementById('ano-atual'),
    // REMOVIDO: atalho do link "Quero cadastrar um ponto" (a seção foi apagada do site).
    // O botãozinho de menu, que só aparece no celular.
    navToggle: document.querySelector('.nav-toggle'),
    // O menu de navegação do topo da página.
    nav: document.getElementById('menu-principal'),
    // O bloco com o mapa do estado que aparece junto com o resultado da busca.
    estadoBloco: document.getElementById('estado'),
    // O pino laranja que marca a região do CEP dentro do mapa do estado.
    estadoPin: document.getElementById('estado-pin'),
    // O círculo pulsante que anima em volta desse pino.
    estadoHalo: document.getElementById('estado-halo'),
    // A linha com o nome da cidade encontrada.
    estadoCidade: document.getElementById('estado-cidade'),
    // A frase de apoio embaixo do nome da cidade.
    estadoLegenda: document.getElementById('estado-legenda')
  // Fecha o objeto el.
  };

  // ------------------------------------------------------------------------
  // MEMÓRIA DA APLICAÇÃO (o "estado")
  // ------------------------------------------------------------------------

  // O estado guarda o que está acontecendo AGORA na tela, para não precisarmos
  // reconstruir tudo do zero a cada clique do usuário.
  var estado = {
    // Vai guardar o objeto do mapa depois de criado (começa vazio).
    mapa: null,
    // De onde a busca partiu: coordenadas, CEP e endereço do usuário.
    usuario: null,
    // A lista de pontos já calculada e ordenada do mais perto ao mais longe.
    ordenados: [],
    // Lista dos materiais marcados no filtro (ex.: ['pilhas', 'oleo']). Lista vazia = sem filtro.
    materiaisAtivos: []
  // Fecha o objeto estado.
  };

  // ========================================================================
  // FUNÇÕES DE APOIO (utilitárias)
  // ========================================================================

  // Limpa um texto deixando apenas os números: soDigitos('01001-000') devolve '01001000'.
  function soDigitos(valor) {
    // Vira texto e troca tudo o que NÃO for número por nada (\D = não dígito; /g = todas as vezes).
    return String(valor || '').replace(/\D/g, '');
  // Fecha a função soDigitos.
  }

  // Aplica a máscara do CEP para exibir bonito na tela: 01001000 vira 01001-000.
  function formatarCep(valor) {
    // Pega só os números e corta em 8 dígitos (o tamanho de um CEP).
    var d = soDigitos(valor).slice(0, 8);
    // Até 5 dígitos devolve sem tracinho, porque ainda não dá para saber onde ele fica.
    if (d.length <= 5) return d;
    // Depois disso, devolve os 5 primeiros dígitos + tracinho + o restante.
    return d.slice(0, 5) + '-' + d.slice(5);
  // Fecha a função formatarCep.
  }

  // SEGURANÇA: troca caracteres perigosos por códigos seguros antes de colocar
  // o texto no HTML. Sem isso, um nome com "<script>" poderia rodar código na página.
  function escaparHtml(valor) {
    // Vira texto (ou texto vazio, se vier nulo) e já encadeia as cinco trocas abaixo.
    return String(valor == null ? '' : valor)
      // Troca & por &amp; (precisa ser o primeiro, senão estragaria as trocas seguintes).
      .replace(/&/g, '&amp;')
      // Troca < por &lt; (impede abrir uma tag HTML).
      .replace(/</g, '&lt;')
      // Troca > por &gt; (impede fechar uma tag HTML).
      .replace(/>/g, '&gt;')
      // Troca aspas duplas por &quot; (impede "escapar" de um atributo).
      .replace(/"/g, '&quot;')
      // Troca aspas simples por &#39; (mesma proteção).
      .replace(/'/g, '&#39;');
  // Fecha a função escaparHtml.
  }

  // Deixa a distância legível: 0,35 -> "350 m" | 2,14 -> "2,1 km" | 42,7 -> "43 km".
  function formatarDistancia(km) {
    // Se o número não for válido, mostra "--".
    if (!isFinite(km)) return '--';
    // Abaixo de 1 km mostra em metros: multiplica por 1000 e arredonda.
    if (km < 1) return Math.round(km * 1000) + ' m';
    // Entre 1 e 10 km mostra uma casa decimal e troca o ponto pela vírgula (padrão brasileiro).
    if (km < 10) return km.toFixed(1).replace('.', ',') + ' km';
    // A partir de 10 km mostra um número inteiro arredondado.
    return Math.round(km) + ' km';
  // Fecha a função formatarDistancia.
  }

  // Distância em linha reta entre dois pontos da Terra (fórmula de Haversine).
  // Atenção: é a distância "de pássaro", não a distância de rua.
  function distanciaKm(lat1, lng1, lat2, lng2) {
    // Raio médio da Terra em quilômetros, usado no final do cálculo.
    var RAIO_TERRA = 6371;
    // Seno e cosseno trabalham com radianos, e as coordenadas chegam em graus: este é o fator de conversão.
    var rad = Math.PI / 180;
    // Diferença de latitude entre os dois pontos, já em radianos.
    var dLat = (lat2 - lat1) * rad;
    // Diferença de longitude entre os dois pontos, também em radianos.
    var dLng = (lng2 - lng1) * rad;
    // Primeira parte do cálculo: junta a diferença de latitude com a de longitude (corrigida pela latitude).
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      // O cosseno das latitudes aparece porque as linhas de longitude ficam mais juntas perto dos polos.
      Math.cos(lat1 * rad) * Math.cos(lat2 * rad) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    // Segunda parte: multiplica pelo raio da Terra e devolve a distância em quilômetros.
    return 2 * RAIO_TERRA * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  // Fecha a função distanciaKm.
  }

  // ------------------------------------------------------------------------
  // ETIQUETAS DE MATERIAL, ENDEREÇO, ROTA E AVISOS
  // ------------------------------------------------------------------------

  // Recebe o "id" de um material (ex.: 'oleo') e devolve o material completo
  // (nome e ícone) que está cadastrado em js/pontos.js.
  function rotuloMaterial(id) {
    // Percorre a lista de materiais, começando na posição 0.
    for (var i = 0; i < MATERIAIS.length; i++) {
      // Se o id bater com o material desta posição, devolve ele e para aqui.
      if (MATERIAIS[i].id === id) return MATERIAIS[i];
    // Fecha o bloco do for.
    }
    // Se não achou nada, devolve um material "genérico" para a tela nunca ficar sem etiqueta.
    return { id: id, rotulo: id, icone: '♻️' };
  // Fecha a função rotuloMaterial.
  }

  // Monta o endereço completo do ponto em uma frase só: rua, bairro e cidade/UF.
  // Exemplo: "Rua das Acácias, 120, Centro, São Paulo - SP".
  function montarEndereco(ponto) {
    // Cria a lista de pedaços na ordem em que devem aparecer na frase.
    var partes = [ponto.endereco, ponto.bairro, ponto.cidade + ' - ' + ponto.uf];
    // filter(Boolean) joga fora pedaços vazios; join(', ') cola os que sobraram separados por vírgula.
    return partes.filter(Boolean).join(', ');
  // Fecha a função montarEndereco.
  }

  // Monta o link do Google Maps que abre a rota em uma nova aba.
  // "origem" é de onde a pessoa está; "ponto" é para onde ela vai.
  function linkRota(origem, ponto) {
    // O Google espera o destino no formato "latitude,longitude".
    var destino = ponto.lat + ',' + ponto.lng;
    // Começa a montar o link já codificando o texto para o formato aceito em endereços de internet.
    var url = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(destino) + '&travelmode=driving';
    // Se soubermos de onde a pessoa parte, acrescentamos a origem também.
    if (origem) {
      // Acrescenta o parâmetro de origem com as coordenadas de quem está buscando.
      url += '&origin=' + encodeURIComponent(origem.lat + ',' + origem.lng);
    // Fecha o bloco do if.
    }
    // Devolve o link pronto, para ser colocado no href do botão "Abrir rota".
    return url;
  // Fecha a função linkRota.
  }

  // Escreve uma mensagem na linha de aviso abaixo do campo de CEP.
  // O "tipo" muda a cor: 'erro' (vermelho), 'ok' (verde-água) ou 'info' (cinza).
  function feedback(mensagem, tipo) {
    // Proteção: se o elemento não existir na página, não faz nada.
    if (!el.feedback) return;
    // Monta o nome da classe CSS juntando a base com o tipo: 'form-feedback' + ' is-erro'.
    el.feedback.className = 'form-feedback' + (tipo ? ' is-' + tipo : '');
    // Coloca a mensagem dentro do elemento. O || '' evita a palavra "undefined" aparecer na tela.
    el.feedback.innerHTML = mensagem || '';
  // Fecha a função feedback.
  }

  /* ========================================================================
     CONSULTAS PUBLICAS: CEP E GEOCODIFICACAO
     ====================================================================== */

  // ========================================================================
  // CONSULTAS PÚBLICAS NA INTERNET: CEP E COORDENADAS
  // ========================================================================

  // Função auxiliar que faz o pedido pela internet (fetch) e já entrega o JSON pronto.
  // Se a resposta não for de sucesso, gera um erro com o código recebido, para quem chamou tratar.
  function buscarJson(url) {
    // Pede a URL avisando que esperamos JSON; quando a resposta chegar, executa a função de dentro do then.
    return fetch(url, { headers: { Accept: 'application/json' } }).then(function (resposta) {
      // Se o servidor respondeu com erro (404, 500...), interrompe aqui mesmo.
      if (!resposta.ok) throw new Error('Falha na consulta (' + resposta.status + ')');
      // Caso contrário, converte o corpo da resposta em um objeto JavaScript.
      return resposta.json();
    // Fecha o then e o fetch.
    });
  // Fecha a função buscarJson.
  }

  // NOVO: hora da última consulta ao OpenStreetMap (Nominatim). Ele pede no máximo 1 consulta por segundo.
  var ultimaNominatim = 0;

  // NOVO: igual ao buscarJson, mas espera o tempo necessário para respeitar o limite do OpenStreetMap.
  function buscarNominatim(url) {
    // Quanto falta para completar ~1 segundo desde a última consulta (se já passou, não espera).
    var espera = ultimaNominatim + 1050 - Date.now();
    // Espera (se precisar) e só então faz a consulta, anotando a hora.
    return (espera > 0 ? esperar(espera) : Promise.resolve()).then(function () {
      // Anota a hora desta consulta.
      ultimaNominatim = Date.now();
      // Faz a consulta e devolve o JSON.
      return buscarJson(url);
    // Fecha o then.
    });
  // Fecha buscarNominatim.
  }

  // BrasilAPI: devolve o endereço e, quando disponível, as coordenadas do CEP.
  // É a nossa fonte principal, porque já traz latitude e longitude.
  function consultarBrasilApi(cep) {
    // Monta a URL juntando o endereço da API com o CEP (somente números).
    return buscarJson(CFG.apiBrasilApi + cep).then(function (dados) {
      // Se a API disser que o CEP não existe, interrompe sinalizando erro.
      // É esse erro que faz o código tentar o ViaCEP logo depois.
      if (!dados || dados.erro) throw new Error('CEP não encontrado');
      // Deu certo: entrega os dados para quem chamou.
      return dados;
    // Fecha o then.
    });
  // Fecha a função consultarBrasilApi.
  }

  // ViaCEP: usado como alternativa quando a BrasilAPI não responde.
  // Ele entrega o endereço, mas NÃO entrega coordenadas.
  function consultarViaCep(cep) {
    // Monta a URL do ViaCEP (ele exige o /json/ no final do endereço).
    return buscarJson(CFG.apiViaCep + cep + '/json/').then(function (dados) {
      // O ViaCEP avisa que o CEP não existe mandando { erro: true }.
      if (!dados || dados.erro) throw new Error('CEP não encontrado');
      // Deu certo: entrega os dados de endereço.
      return dados;
    // Fecha o then.
    });
  // Fecha a função consultarViaCep.
  }

  // NOVO: deixa um nome comparável (sem acento, sem pontuação, minúsculo): "São Paulo" vira "sao paulo".
  function normalizarNome(texto) {
    // normalize('NFD') separa a letra do acento; o primeiro replace apaga os acentos e o segundo, a pontuação.
    return String(texto == null ? '' : texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  // Fecha normalizarNome.
  }

  // NOVO: o resultado do mapa está na cidade esperada? É isto que impede o ponto de "pular" para uma rua
  // de mesmo nome em OUTRA cidade (ex.: Penha, em São Paulo, caindo em Guarulhos).
  function mesmaCidade(resultado, cidade) {
    // Sem cidade esperada não há como conferir: aceita.
    if (!normalizarNome(cidade)) return true;
    // Dados de endereço que o mapa devolve (cidade, vila, município...).
    var a = (resultado && resultado.address) || {};
    // Confere só estes campos (o nome do ESTADO fica de fora de propósito: "São Paulo" também é o nome do estado!).
    return [a.city, a.town, a.village, a.municipality].some(function (nome) {
      return normalizarNome(nome) === normalizarNome(cidade);
    // Fecha o some.
    });
  // Fecha mesmaCidade.
  }

  // NOVO: procura no mapa e devolve o primeiro resultado que esteja na cidade esperada.
  // "parametros" pode ser { street: 'Rua X', city: 'São Paulo' } (busca estruturada) ou { q: 'texto livre' }.
  function geocodificarNaCidade(parametros, cidade) {
    // Pede até 5 resultados com os dados de endereço, só no Brasil, identificando o projeto.
    var url = CFG.apiNominatim + 'search?format=json&limit=5&addressdetails=1&countrycodes=br' +
      '&email=' + encodeURIComponent(CFG.contatoTecnico);
    // Acrescenta cada parâmetro da busca.
    Object.keys(parametros).forEach(function (chave) { url += '&' + chave + '=' + encodeURIComponent(parametros[chave]); });
    // Consulta e escolhe o primeiro resultado que está na cidade certa.
    return buscarNominatim(url).then(function (resultados) {
      // filter fica só com os resultados da cidade esperada; [0] pega o melhor deles.
      var certo = (resultados || []).filter(function (r) { return mesmaCidade(r, cidade); })[0];
      // Nenhum resultado na cidade certa: é melhor não achar do que achar no lugar errado.
      if (!certo) throw new Error('Endereço não localizado no mapa');
      // O Nominatim chama a longitude de "lon".
      return { lat: parseFloat(certo.lat), lng: parseFloat(certo.lon) };
    // Fecha o then.
    });
  // Fecha geocodificarNaCidade.
  }

  // NOVO: confere se uma posição (já conhecida) está mesmo na cidade esperada. Devolve true, false ou null (não deu para conferir).
  function posicaoEstaNaCidade(lat, lng, cidade) {
    // Modo "reverso": das coordenadas para o endereço, no nível da cidade (zoom=10).
    var url = CFG.apiNominatim + 'reverse?format=json&zoom=10&addressdetails=1' +
      '&email=' + encodeURIComponent(CFG.contatoTecnico) + '&lat=' + lat + '&lon=' + lng;
    // Se o resultado está na cidade, true; se o serviço falhar, null (não bloqueia por causa de uma falha de internet).
    return buscarNominatim(url).then(function (r) { return mesmaCidade(r, cidade); }).catch(function () { return null; });
  // Fecha posicaoEstaNaCidade.
  }

  // OpenCEP: 3ª opção, só usada se BrasilAPI e ViaCEP falharem. Devolve os mesmos campos do ViaCEP.
  function consultarOpenCep(cep) {
    // Monta a URL juntando o endereço da API com o CEP (somente números).
    return buscarJson(CFG.apiOpenCEP + cep).then(function (dados) {
      // Sem dados ou com aviso de erro: o CEP não existe.
      if (!dados || dados.erro || dados.error) throw new Error('CEP não encontrado');
      // Deu certo: entrega os dados de endereço.
      return dados;
    // Se o servidor respondeu 404, também significa "CEP não existe" (e não "sem internet").
    }, function (erro) {
      // Troca a mensagem técnica por uma que a tela sabe explicar.
      if (erro && erro.message && erro.message.indexOf('(404)') !== -1) throw new Error('CEP não encontrado');
      // Qualquer outro erro segue como estava.
      throw erro;
    // Fecha o then.
    });
  // Fecha a função consultarOpenCep.
  }

  // Nominatim (OpenStreetMap): converte um endereço escrito em coordenadas.
  function geocodificar(consulta) {
    // Monta a URL da consulta. Os pedaços importantes:
    // format=json -> resposta em JSON; limit=1 -> só o melhor resultado;
    // countrycodes=br -> busca só no Brasil; email=... -> identificação exigida pelo serviço;
    // q=... -> o endereço pesquisado, já codificado para caber em uma URL.
    var url = CFG.apiNominatim + 'search?format=json&limit=1&countrycodes=br' +
      // Acrescenta o e-mail de contato exigido pela política de uso do Nominatim.
      '&email=' + encodeURIComponent(CFG.contatoTecnico) +
      // Acrescenta o endereço que queremos localizar.
      '&q=' + encodeURIComponent(consulta);

    // Dispara a consulta e espera o resultado chegar.
    return buscarNominatim(url).then(function (resultados) {
      // Se vier uma lista vazia, não achamos o lugar: sinaliza erro.
      if (!resultados || !resultados.length) throw new Error('Endereço não localizado no mapa');
      // O Nominatim devolve texto, então convertemos para número com parseFloat.
      // Ele chama a longitude de "lon".
      return { lat: parseFloat(resultados[0].lat), lng: parseFloat(resultados[0].lon) };
    // Fecha o then.
    });
  // Fecha a função geocodificar.
  }

  // Nominatim reverso: coordenadas -> endereço (usado no botão de localização).
  // É o caminho contrário do geocodificar: aqui partimos das coordenadas.
  function geocodificarReverso(lat, lng) {
    // Monta a URL do modo "reverse" (reverso) do Nominatim.
    var url = CFG.apiNominatim + 'reverse?format=json&zoom=16&addressdetails=1' +
      // Acrescenta o e-mail de contato exigido pela política de uso do serviço.
      '&email=' + encodeURIComponent(CFG.contatoTecnico) +
      // Acrescenta a latitude e a longitude que queremos "traduzir" em endereço.
      '&lat=' + lat + '&lon=' + lng;

    // Consulta o serviço e, se der certo, pega só o campo display_name,
    // que é o endereço completo em uma linha só.
    return buscarNominatim(url)
      .then(function (dados) { return dados && dados.display_name ? dados.display_name : ''; })
      // Aqui a falha NÃO é um problema: se o endereço não vier, devolvemos texto vazio
      // e a tela simplesmente não mostra o complemento.
      .catch(function () { return ''; });
  // Fecha a função geocodificarReverso.
  }

  // NOVO: descobre o ENDEREÇO do CEP (rua, bairro, cidade, UF) em até 3 fontes. Devolve com os nomes de campo do ViaCEP.
  // Se a BrasilAPI mandou coordenadas, elas vêm junto (lat/lng), mas só serão usadas depois de conferidas.
  async function consultarEnderecoDoCep(cep) {
    // 1ª fonte: BrasilAPI.
    try {
      // Pergunta o CEP.
      var b = await consultarBrasilApi(cep);
      // Coordenadas que a BrasilAPI achou (podem não existir, ou estar na cidade errada).
      var c = b.location && b.location.coordinates;
      // Devolve com os nomes de campo padronizados.
      return { logradouro: b.street, bairro: b.neighborhood, localidade: b.city, uf: b.state,
        lat: c ? parseFloat(c.latitude) : NaN, lng: c ? parseFloat(c.longitude) : NaN };
    } catch (e1) { /* tenta a próxima fonte */ }
    // 2ª fonte: ViaCEP.
    try { return await consultarViaCep(cep); } catch (e2) { /* tenta a próxima fonte */ }
    // 3ª fonte: OpenCEP (se também falhar, o erro dela é o que a tela mostra).
    return consultarOpenCep(cep);
  // Fecha consultarEnderecoDoCep.
  }

  // NOVO: acha a posição no mapa a partir do endereço do CEP, SEMPRE dentro da cidade do CEP.
  async function posicaoDoEndereco(d) {
    // Cidade do CEP: é ela que decide se um resultado do mapa é aceito.
    var cidade = d.localidade;
    // 1) Rua do CEP + cidade (busca estruturada: o mapa só procura a rua nessa cidade).
    if (d.logradouro) {
      try { return { pos: await geocodificarNaCidade({ street: d.logradouro, city: cidade }, cidade), origem: 'rua do CEP' }; } catch (e) { /* segue */ }
    }
    // 2) Rua não achada no mapa: usa o bairro do CEP + cidade.
    if (d.bairro) {
      try { return { pos: await geocodificarNaCidade({ q: [d.bairro, cidade, d.uf, 'Brasil'].filter(Boolean).join(', ') }, cidade), origem: 'bairro do CEP' }; } catch (e) { /* segue */ }
    }
    // 3) Coordenadas da BrasilAPI, mas só se a posição estiver mesmo na cidade do CEP (false = está em outra cidade: descarta).
    if (isFinite(d.lat) && isFinite(d.lng) && (await posicaoEstaNaCidade(d.lat, d.lng, cidade)) !== false) {
      return { pos: { lat: d.lat, lng: d.lng }, origem: 'coordenadas da BrasilAPI' };
    }
    // 4) CEP "geral" da cidade (sem rua e sem bairro): o centro da cidade é a posição correta.
    if (!d.logradouro && !d.bairro && cidade) {
      return { pos: await geocodificarNaCidade({ q: [cidade, d.uf, 'Brasil'].filter(Boolean).join(', ') }, cidade), origem: 'centro da cidade do CEP' };
    }
    // Nada confiável: melhor avisar do que colocar no lugar errado.
    throw new Error('Endereço não localizado no mapa');
  // Fecha posicaoDoEndereco.
  }

  // CEP -> { lat, lng, endereco, cep, origem }
  // MUDANÇA: antes pegava a coordenada pronta da BrasilAPI (achada só pelo NOME da rua, sem conferir a cidade).
  // Agora: 1) descobre o endereço do CEP; 2) acha a posição DENTRO da cidade desse CEP.
  // É usada tanto na busca do visitante quanto para posicionar os pontos novos da planilha.
  async function localizarPorCep(cep) {
    // Endereço do CEP (3 fontes de reserva).
    var d = await consultarEnderecoDoCep(cep);
    // Texto do endereço que aparece para a pessoa: rua, bairro e cidade/UF (filter(Boolean) descarta vazios).
    var endereco = [d.logradouro, d.bairro, d.localidade + ' - ' + d.uf].filter(Boolean).join(', ');
    // Posição confiável dentro da cidade do CEP.
    var achou = await posicaoDoEndereco(d);
    // Resultado no formato padrão da busca.
    return { lat: achou.pos.lat, lng: achou.pos.lng, cep: cep, endereco: endereco, origem: achou.origem };
  // Fecha a função localizarPorCep.
  }

  // ========================================================================
  // CÁLCULO DE DISTÂNCIA E ORDENAÇÃO
  // ========================================================================

  /* ==========================================================================
     NOVO: DISTÂNCIA PELO CAMINHO MAIS RÁPIDO (DE CARRO)
     Usa o serviço público OSRM (OpenStreetMap). Uma única consulta traz a distância e o
     tempo do caminho mais rápido do usuário até os pontos candidatos (os mais próximos em
     linha reta). Se o serviço falhar, o site volta sozinho para a distância em linha reta.
     Para trocar de servidor, defina apiOsrm em js/pontos.js (ex.: seu próprio OSRM).
     ========================================================================== */
  var URL_OSRM = String(CFG.apiOsrm || 'https://router.project-osrm.org/').replace(/\/?$/, '/');
  var ROTAS = {}; // memória: posição do usuário -> { mapa: { idDoPonto: { km, min } }, quando }

  function chaveUsuarioRota(usuario) {
    return Number(usuario.lat).toFixed(4) + ',' + Number(usuario.lng).toFixed(4);
  }

  // NOVO: interruptor que decide se o tempo de carro aparece na tela (false = escondido do usuário).
  // O cálculo das rotas continua funcionando normalmente; só o TEXTO deixa de ser mostrado.
  var MOSTRAR_TEMPO_CARRO = false; // troque para true se um dia quiser mostrar "X min de carro" de novo

  // 75 -> "1 h 15 min" | 12 -> "12 min"
  function formatarTempo(min) {
    if (!isFinite(min)) return '';
    var m = Math.max(1, Math.round(min));
    if (m < 60) return m + ' min';
    var h = Math.floor(m / 60), r = m % 60;
    return h + ' h' + (r ? ' ' + r + ' min' : '');
  }

  // Busca (uma vez por posição) as rotas até os candidatos. Nunca dá erro: no pior caso devolve mapa vazio.
  async function carregarRotas(usuario) {
    var chave = chaveUsuarioRota(usuario);
    var guardado = ROTAS[chave];
    // Reaproveita: se já temos rotas, ou se falhou há menos de 1 minuto (evita esperar timeout a cada clique no filtro).
    if (guardado && (Object.keys(guardado.mapa).length || Date.now() - guardado.quando < 60000)) return guardado.mapa;
    var mapa = {};
    try {
      // Candidatos: os mais próximos em linha reta (pelo menos o limite da lista).
      var quantos = Math.max(Number(CFG.candidatosRota) || 25, CFG.limitePontos);
      var candidatos = PONTOS.map(function (p) {
        return { p: p, d: distanciaKm(usuario.lat, usuario.lng, p.lat, p.lng) };
      }).sort(function (a, b) { return a.d - b.d; }).slice(0, quantos).map(function (x) { return x.p; });
      if (candidatos.length) {
        // OSRM usa "longitude,latitude". Índice 0 = usuário; 1..N = candidatos.
        var coords = [usuario].concat(candidatos).map(function (c) {
          return Number(c.lng).toFixed(6) + ',' + Number(c.lat).toFixed(6);
        }).join(';');
        var url = URL_OSRM + 'table/v1/driving/' + coords + '?sources=0&annotations=distance,duration';
        var ctrl = window.AbortController ? new AbortController() : null;
        var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 7000);
        var resp = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
        clearTimeout(timer);
        if (!resp.ok) throw new Error('HTTP ' + resp.status);
        var dados = await resp.json();
        if (dados.code !== 'Ok' || !dados.distances || !dados.durations) throw new Error('resposta ' + dados.code);
        candidatos.forEach(function (p, i) {
          var metros = dados.distances[0][i + 1];
          var segundos = dados.durations[0][i + 1];
          if (metros != null && segundos != null) mapa[p.id] = { km: metros / 1000, min: segundos / 60 };
        });
      }
    } catch (e) {
      if (window.console) console.warn('EcoPatas: não consegui calcular as rotas, usando linha reta ->', e && e.message ? e.message : e);
      mapa = {};
    }
    ROTAS[chave] = { mapa: mapa, quando: Date.now() };
    return mapa;
  }

  // NOVO: desenho do caminho mais rápido pelas ruas (a linha laranja do mapa). Guardado em memória por busca + ponto.
  var GEOMETRIAS = {};
  async function buscarCaminhoDaRua(usuario, ponto) {
    var chave = chaveUsuarioRota(usuario) + '>' + ponto.id;
    if (GEOMETRIAS[chave]) return GEOMETRIAS[chave];
    var url = URL_OSRM + 'route/v1/driving/' +
      Number(usuario.lng).toFixed(6) + ',' + Number(usuario.lat).toFixed(6) + ';' +
      Number(ponto.lng).toFixed(6) + ',' + Number(ponto.lat).toFixed(6) +
      '?overview=full&geometries=geojson&steps=false';
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 7000);
    try {
      var resp = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
      if (!resp.ok) throw new Error('HTTP ' + resp.status);
      var dados = await resp.json();
      if (dados.code !== 'Ok' || !dados.routes || !dados.routes[0] || !dados.routes[0].geometry) throw new Error('resposta ' + dados.code);
      // GeoJSON vem como [longitude, latitude]; o Google Maps quer {lat, lng}.
      var caminho = dados.routes[0].geometry.coordinates.map(function (c) { return { lat: c[1], lng: c[0] }; });
      GEOMETRIAS[chave] = caminho;
      return caminho;
    } finally {
      clearTimeout(timer);
    }
  }

  // Recebe de onde a pessoa está e qual filtro está ligado; devolve a lista de
  // pontos do mais perto ao mais longe, já cortada no limite configurado.
  function ordenarPorDistancia(usuario, materiaisAtivos) {
    // Cria uma CÓPIA de cada ponto (com Object.assign) e acrescenta um campo novo
    // chamado "distancia" com a distância em km até o usuário.
    // Copiar é importante para não alterar a base original de pontos.
    // NOVO: rotas já carregadas para esta posição (vazio = usa linha reta).
    var rotas = (ROTAS[chaveUsuarioRota(usuario)] || {}).mapa || {};
    var temRotas = Object.keys(rotas).length > 0;
    // Com rotas, a lista fica só com os candidatos (assim ninguém é comparado em critérios diferentes).
    var base = temRotas ? PONTOS.filter(function (ponto) { return rotas[ponto.id]; }) : PONTOS;
    var lista = base.map(function (ponto) {
      var r = rotas[ponto.id];
      return Object.assign({}, ponto, {
        // Distância do caminho mais rápido (se houver) ou, senão, em linha reta.
        distancia: r ? r.km : distanciaKm(usuario.lat, usuario.lng, ponto.lat, ponto.lng),
        minutos: r ? r.min : null,
        porRota: !!r
      });
    });

    // MUDANÇA: o filtro não apaga mais nenhum ponto; ele só MARCA (campo "aceita") quem recebe os itens escolhidos.
    lista.forEach(function (ponto) {
      // Sem nenhum item marcado, todo ponto conta como "aceita"; com itens marcados, o ponto precisa receber TODOS eles (every).
      // (Para aceitar QUALQUER um dos marcados, troque "every" por "some".)
      ponto.aceita = !materiaisAtivos || !materiaisAtivos.length || materiaisAtivos.every(function (id) {
        // indexOf devolve -1 quando o ponto NÃO recebe aquele item.
        return (ponto.materiais || []).indexOf(id) !== -1;
      // Fecha o every.
      });
    // Fecha o forEach da marcação.
    });

    // Ordena: quem aceita vem primeiro; dentro de cada grupo, do mais perto ao mais longe.
    lista.sort(function (a, b) {
      // Se um aceita e o outro não, quem aceita sobe (Number(true) = 1, Number(false) = 0).
      if (a.aceita !== b.aceita) return Number(b.aceita) - Number(a.aceita);
      // Se os dois estão no mesmo grupo, desempata pela distância.
      return a.distancia - b.distancia;
    // Fecha a função de comparação.
    });
    // Devolve no máximo "limitePontos" itens (configurado em js/pontos.js).
    return lista.slice(0, CFG.limitePontos);
  // Fecha a função ordenarPorDistancia.
  }

  // ========================================================================
  // ÍCONES EMBUTIDOS NO CÓDIGO (todos com o mesmo traço, no estilo da marca)
  // ========================================================================

  // Cada item é só o "miolo" de um desenho em SVG. A moldura completa é montada
  // pela função iconeSvg, logo abaixo. Usar SVG (em vez de imagem) deixa os
  // ícones nítidos em qualquer tamanho e na cor que o CSS mandar.
  var ICONES = {
    // Alfinete de mapa, usado no selo "Ponto mais próximo".
    pin: '<path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    // Relógio, usado na linha "Funcionamento".
    relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    // Telefone, usado na linha "Contato".
    fone: '<path d="M5 3h3l2 5-2 1a12 12 0 0 0 6 6l1-2 5 2v3a2 2 0 0 1-2 2A17 17 0 0 1 3 5a2 2 0 0 1 2-2z"/>',
    // Seta de rota, usada no botão "Abrir rota".
    rota: '<path d="M3 11l19-8-8 19-2-9-9-2z"/>',
    // Alvo/mira, usado no botão "Ver no mapa".
      alvo: '<circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
    // NOVO: sacola, usada no aviso do limite de sacolas.
    sacola: '<path d="M6 8h12l-1 12H7L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'
  };

  // Monta a moldura do SVG em volta do ícone escolhido.
  // "tamanho" é opcional: se você não informar, ele usa 18 pixels.
  function iconeSvg(caminho, tamanho) {
    // Primeira parte da tag: tamanho, cor herdada do CSS (currentColor) e traço arredondado.
    return '<svg viewBox="0 0 24 24" width="' + (tamanho || 18) + '" height="' + (tamanho || 18) +
      '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" ' +
      // Segunda parte: aria-hidden esconde o desenho de leitores de tela (o texto ao lado já explica).
      'stroke-linejoin="round" aria-hidden="true">' + caminho + '</svg>';
  // Fecha a função iconeSvg.
  }

  // ========================================================================
  // DESENHAR NA TELA: CARTÃO DESTAQUE, LISTA, FILTROS E NÚMEROS
  // ========================================================================

  // Preenche o cartão grande (o do ponto mais próximo) com as informações do ponto.
  function renderDestaque(ponto, usuario) {
    // Monta as etiquetas dos materiais que este ponto recebe.
    // Cada material vira um <li> com o ícone e o nome cadastrado em pontos.js.
    var chips = (ponto.materiais || []).map(function (id) {
      // Descobre o nome e o ícone do material a partir do id (ex.: 'oleo').
      var mat = rotuloMaterial(id);
      // Monta a etiqueta em HTML, escapando o texto por segurança.
      return '<li class="chip-material' + (mat.destaque ? ' chip-destaque' : '') + '">' + mat.icone + ' ' + escaparHtml(mat.rotulo) + '</li>';
    // Junta todas as etiquetas em um único texto de HTML.
    }).join('');

    // Decide a frase que explica de onde a distância foi medida:
    // se a busca veio de um CEP, mostra o CEP; se veio do GPS, mostra "sua localização".
    var referencia = usuario.cep
      ? 'a partir do CEP ' + escaparHtml(formatarCep(usuario.cep)) // MUDANÇA: tirei o "em linha reta"; fica só a origem
      : 'a partir da sua localização'; // MUDANÇA: idem

    // Aqui começa a montar o conteúdo HTML do cartão, pedaço por pedaço.
    el.destaque.innerHTML =
      // Selo laranja escrito "Ponto mais próximo", com o ícone de alfinete.
      '<span class="badge-mais-proximo">' + iconeSvg(ICONES.pin, 14) + ' Ponto mais próximo</span>' +
      // Nome do ponto de coleta.
      '<h3 class="ponto-nome">' + escaparHtml(ponto.nome) + '</h3>' +
      // Tipo do ponto (ONG, Pet shop...). Se não tiver, escreve "Ponto de coleta".
      '<span class="ponto-tipo">' + escaparHtml(ponto.tipo || 'Ponto de coleta') + '</span>' +
      // Distância em destaque (número grande) + a frase de referência.
      '<p class="distancia-destaque"><strong>' + formatarDistancia(ponto.distancia) + '</strong>' +
      '<span>' + referencia + '</span></p>' +
      // Começa a lista de informações (endereço, horário, contato).
      '<ul class="info-lista">' +
        // Endereço completo montado pela função montarEndereco + o CEP do ponto.
        '<li>' + iconeSvg(ICONES.pin) + '<span><b>Endereço:</b> ' +
          escaparHtml(montarEndereco(ponto)) + ' — CEP ' + escaparHtml(ponto.cep || 'não informado') + '</span></li>' +
        // Horário de funcionamento (se não tiver, avisa para consultar).
        '<li>' + iconeSvg(ICONES.relogio) + '<span><b>Funcionamento:</b> ' +
          escaparHtml(ponto.horario || 'consulte o ponto') + '</span></li>' +
        // Telefone: só aparece se o ponto tiver telefone cadastrado (senão, string vazia).
        (ponto.telefone
          ? '<li>' + iconeSvg(ICONES.fone) + '<span><b>Contato:</b> ' + escaparHtml(ponto.telefone) + '</span></li>'
          : '') +
      // Fecha a lista de informações.
      '</ul>' +
      // Materiais aceitos: o título e as etiquetas só aparecem se houver alguma.
            // NOVO: aviso fixo do limite de sacolas, logo acima de "O que este ponto recebe" (aparece em todo cartão).
      '<p class="aviso-sacolas">' + iconeSvg(ICONES.sacola, 22) + '<span> O maximo permitido para doação dos pontos de coleta são <strong>3 sacolas.</strong></span></p>' +
      (chips ? '<h4>O que este ponto recebe</h4><ul class="chips-materiais">' + chips + '</ul>' : '') +
      // Começa a área dos botões de ação.
      '<div class="card-acoes">' +
        // Botão laranja que abre a rota no Google Maps em uma aba nova.
        '<a class="btn btn-primary" href="' + linkRota(usuario, ponto) +
          '" target="_blank" rel="noopener">' + iconeSvg(ICONES.rota) + ' Abrir rota</a>' +
        // Botão claro que aproxima o mapa neste ponto (o clique é tratado pelos eventos).
        '<button type="button" class="btn btn-ghost" data-centralizar="' + escaparHtml(ponto.id) + '">' +
          iconeSvg(ICONES.alvo) + ' Ver no mapa</button>' +
      // Fecha a área dos botões.
      '</div>' +
      // Observação do ponto: aparece só se existir (ex.: "Retirar senha na recepção").
      (ponto.obs ? '<p class="ponto-obs">' + escaparHtml(ponto.obs) + '</p>' : '');
  // Fecha a função renderDestaque.
  }

  // Preenche a lista de pontos que aparece abaixo do mapa.
  function renderLista(lista, usuario) {
    // Se a lista veio vazia, mostra apenas o aviso e para por aqui.
    if (!lista.length) {
      // Limpa a lista antiga.
      el.lista.innerHTML = '';
      // Mostra o aviso "nenhum ponto aceita o material selecionado".
      el.listaVazia.hidden = false;
      // Sai da função sem desenhar mais nada.
      return;
    // Fecha o bloco do if.
    }

    // Como temos itens, esconde o aviso de lista vazia.
    el.listaVazia.hidden = true;
    // Para cada ponto da lista, monta um <li> com as informações e junta tudo.
    el.lista.innerHTML = lista.map(function (ponto, indice) {
      // O primeiro item (indice 0) ganha a classe extra que o pinta de laranja.
      return '<li class="point-item' + (ponto.aceita && indice === 0 ? ' is-proximo' : '') + (ponto.aceita ? '' : ' is-apagado') + '">' +
        // A bolinha com o número da posição (1, 2, 3...).
        '<span class="point-rank" aria-hidden="true">' + (ponto.aceita ? indice + 1 : '–') + '</span>' +
        // Começa o bloco de textos.
        '<div class="point-corpo">' +
          // Nome do ponto de coleta.
          '<h4>' + escaparHtml(ponto.nome) + '</h4>' +
          // Se o ponto NÃO recebe algum item marcado, mostra a etiqueta dizendo quais itens faltam (por isso ele está esmaecido).
          (ponto.aceita ? '' : '<p class="point-aviso">Não recebe: ' + estado.materiaisAtivos.filter(function (id) {
            // Fica só com os itens marcados que este ponto NÃO recebe.
            return (ponto.materiais || []).indexOf(id) === -1;
          // Troca cada id pelo nome amigável, escapa por segurança e junta com vírgula.
          }).map(function (id) { return escaparHtml(rotuloMaterial(id).rotulo); }).join(', ') + '</p>') +
          // Endereço completo + CEP.
          '<p class="point-linha">' + escaparHtml(montarEndereco(ponto)) +
            ' · CEP ' + escaparHtml(ponto.cep || 'não informado') + '</p>' +
          // Horário: só aparece se o ponto tiver horário cadastrado.
          (ponto.horario ? '<p class="point-linha">' + escaparHtml(ponto.horario) + '</p>' : '') +
        // Fecha o bloco de textos.
        '</div>' +
        // Começa o bloco da direita, com a distância e os links.
        '<div class="point-distancia">' +
          // Distância em destaque.
          '<strong>' + formatarDistancia(ponto.distancia) + '</strong>' +
          // Legenda embaixo do número, diferente para o primeiro item.
          // MUDANÇA: o "X min de carro" só aparece se MOSTRAR_TEMPO_CARRO for true (hoje está escondido).
          '<span>' + (ponto.aceita && indice === 0 ? 'mais próximo' : '') + (MOSTRAR_TEMPO_CARRO && ponto.porRota ? (ponto.aceita && indice === 0 ? ' · ' : '') + formatarTempo(ponto.minutos) + ' de carro' : '') + '</span>' + // legenda do item da lista: "mais próximo" e, opcionalmente, o tempo de carro
          // Dois links rápidos: abrir a rota e centralizar o mapa.
          '<div class="point-links">' +
            // Link para o Google Maps (abre em aba nova).
            '<a href="' + linkRota(usuario, ponto) + '" target="_blank" rel="noopener">Rota</a>' +
            // Link que aproxima o mapa neste ponto (marcado com data-centralizar).
            '<a href="#" data-centralizar="' + escaparHtml(ponto.id) + '">Mapa</a>' +
          // Fecha o bloco dos links.
          '</div>' +
        // Fecha o bloco da direita.
        '</div>' +
      // Fecha o item da lista.
      '</li>';
    // Junta todos os itens em um único texto de HTML.
    }).join('');
  // Fecha a função renderLista.
  }

  // Desenha TODOS os materiais que dá para doar como botões de marcar/desmarcar, cada um com a quantidade de pontos que o aceitam.
  // Os botões nascem da lista MATERIAIS de js/pontos.js: cadastrou um material lá, ele ganha botão sozinho.
  function renderFiltros() {
    // Proteção: se a faixa de filtros não existir na página, não faz nada.
    if (!el.filtros) return;

    // Objeto que guarda quantos pontos aceitam cada material, ex.: { tampinhas: 42, pilhas: 3 }.
    var contagem = {};
    // Para cada ponto cadastrado...
    PONTOS.forEach(function (ponto) {
      // ...e para cada material que ele aceita, soma 1 na contagem daquele material.
      (ponto.materiais || []).forEach(function (id) { contagem[id] = (contagem[id] || 0) + 1; });
    });

    // Função interna que monta o HTML de UM botão; "ligado" diz se está marcado e "extra" acrescenta classes CSS.
    function montarBotao(id, texto, total, ligado, extra) {
      // data-material guarda o id lido no clique; aria-pressed avisa leitores de tela se o botão está marcado.
      return '<button type="button" class="chip' + (extra || '') + '" data-material="' + escaparHtml(id) + '" aria-pressed="' + (ligado ? 'true' : 'false') + '">' +
        // Texto (ícone + nome) e a bolinha com a quantidade de pontos.
        texto + ' <span class="chip-qtd">' + total + '</span></button>';
    // Fecha a função interna montarBotao.
    }

    // O botão "Todos" (= sem filtro) fica marcado quando nenhum material está escolhido.
    var botaoTodos = montarBotao('todos', 'Todos', PONTOS.length, estado.materiaisAtivos.length === 0, '');
    // NOVO: lista dos botões dos itens em destaque (os que somam cerca de 90% das entregas).
    var botoesDestaque = [];
    // NOVO: lista dos botões dos demais itens.
    var botoesOutros = [];
    // Percorre TODOS os materiais cadastrados, mesmo os que nenhum ponto aceita ainda.
    MATERIAIS.forEach(function (mat) {
      // Pega quantos pontos aceitam este material (0 se nenhum).
      var total = contagem[mat.id] || 0;
      // Cria o botão: item em destaque ganha "chip-destaque"; material sem nenhum ponto ganha "chip-sem-ponto".
      var botao = montarBotao(mat.id, mat.icone + ' ' + escaparHtml(mat.rotulo), total,
        estado.materiaisAtivos.indexOf(mat.id) !== -1, (mat.destaque ? ' chip-destaque' : '') + (total ? '' : ' chip-sem-ponto'));
      // Guarda o botão no grupo certo: destaque ou outros.
      (mat.destaque ? botoesDestaque : botoesOutros).push(botao);
    // Fecha o forEach dos materiais.
    });

    // Guarda qual botão tinha o foco do teclado, para devolver o foco depois de redesenhar.
    var focado = document.activeElement && document.activeElement.getAttribute ? document.activeElement.getAttribute('data-material') : null;
    // Coloca todos os botões dentro da faixa de filtros.
    el.filtros.innerHTML =
      // Grupo 1: só o botão "Todos".
      '<div class="filtro-grupo">' + botaoTodos + '</div>' +
      // Grupo 2: itens em destaque, com um título explicando o motivo.
      '<div class="filtro-grupo"><p class="filtro-grupo-titulo">⭐ Mais doados (cerca de 90% das entregas)</p>' +
        // Os botões dos itens em destaque ficam dentro de uma linha que quebra sozinha.
        '<div class="filtro-botoes">' + botoesDestaque.join('') + '</div></div>' +
      // Grupo 3: os demais itens.
      '<div class="filtro-grupo"><p class="filtro-grupo-titulo">Outros itens</p>' +
        // Os botões dos outros itens ficam em outra linha que quebra sozinha.
        '<div class="filtro-botoes">' + botoesOutros.join('') + '</div></div>';
    // Se havia um botão focado, acha o equivalente novo e devolve o foco a ele.
    if (focado) {
      // Procura o botão novo com o mesmo data-material.
      var novoFoco = el.filtros.querySelector('button[data-material="' + focado + '"]');
      // Se achou, devolve o foco.
      if (novoFoco) novoFoco.focus();
    // Fecha o if do foco.
    }
  // Fecha a função renderFiltros.
  }

  // Escreve embaixo dos botões uma frase deixando CLARO que há um filtro ligado, quais itens e quantos pontos sobraram.
  function atualizarStatusFiltro(lista) {
    // Proteção: se a frase não existir na página, não faz nada.
    if (!el.filtroStatus) return;
    // Singular ou plural conforme a quantidade de pontos.
    var pontos = lista.length + (lista.length === 1 ? ' ponto' : ' pontos');
    // Sem nenhum material marcado: informa que NÃO há filtro.
    if (!estado.materiaisAtivos.length) {
      // Frase do caso "sem filtro".
      el.filtroStatus.textContent = 'Nenhum filtro ligado: mostrando os ' + pontos + ' mais próximos, de qualquer material.';
      // Termina aqui.
      return;
    // Fecha o if do caso "sem filtro".
    }
    // Monta o texto dos itens marcados: "Pilhas e baterias + Vidros".
    var nomes = estado.materiaisAtivos.map(function (id) { return escaparHtml(rotuloMaterial(id).rotulo); }).join(' + ');
    // Escreve o aviso de filtro ativo (em HTML, para poder destacar o texto e incluir o botão de limpar).
    el.filtroStatus.innerHTML = '<span class="filtro-ativo">Filtro ativo</span> ' + nomes + ' — ' +
      // Se sobrou algum ponto, diz quantos; se não, orienta a pessoa.
      (lista.length ? pontos + ' que aceitam todos esses itens. Os demais ficam esmaecidos na lista.' : 'nenhum ponto aceita todos esses itens juntos.') +
      // Botão que desliga o filtro (data-material="todos" é tratado pelo mesmo clique dos botões).
      ' <button type="button" class="filtro-limpar" data-material="todos">Limpar filtro</button>';
  // Fecha a função atualizarStatusFiltro.
  }

  // Preenche os números da seção "Impacto" (pontos cadastrados, materiais e cidades).
  // Tudo é calculado a partir da base, então nunca ficam números "inventados".
  function atualizarEstatisticas() {
    // Objeto que vai guardar os materiais encontrados (sem repetir).
    var materiais = {};
    // Objeto que vai guardar as cidades encontradas (sem repetir).
    var cidades = {};

    // Para cada ponto cadastrado...
    PONTOS.forEach(function (ponto) {
      // ...marca cada material que ele aceita.
      (ponto.materiais || []).forEach(function (id) { materiais[id] = true; });
      // ...e marca a cidade dele. Usamos "cidade/UF" em minúsculas para não
      // contar a mesma cidade duas vezes por causa de maiúsculas/minúsculas.
      if (ponto.cidade) cidades[(ponto.cidade + '/' + (ponto.uf || '')).toLowerCase()] = true;
    // Fecha o bloco do forEach.
    });

    // Junta os três números que vamos mostrar na tela.
    var valores = {
      // Quantos pontos existem na base.
      pontos: PONTOS.length,
      // Quantos materiais diferentes algum ponto aceita (Object.keys conta as chaves).
      materiais: Object.keys(materiais).length,
      // Quantas cidades diferentes são atendidas.
      cidades: Object.keys(cidades).length
    };

    // Para cada um dos três números...
    Object.keys(valores).forEach(function (chave) {
      // ...procura na página o elemento marcado com [data-stat="nomeDoNumero"].
      var alvo = document.querySelector('[data-stat="' + chave + '"]');
      // Se ele existir, escreve o número dentro dele.
      if (alvo) alvo.textContent = valores[chave];
    // Fecha o bloco do forEach.
    });

    // Se existir a lista de materiais da seção Impacto, preenche cada item com ícone + nome.
    if (el.materiaisResumo) {
      el.materiaisResumo.innerHTML = MATERIAIS.map(function (mat) {
        // Item em destaque ganha a classe "chip-destaque" (laranja) na seção Impacto.
        return '<li' + (mat.destaque ? ' class="chip-destaque"' : '') + '>' + mat.icone + ' ' + escaparHtml(mat.rotulo) + '</li>';
      }).join('');
    // Fecha o bloco do if.
    }
  // Fecha a função atualizarEstatisticas.
  }

  /* ========================================================================
     MAPA (Google Maps API com a chave informada)
     ====================================================================== */

  // REMOVIDO: pinSvg e iconePonto eram restos do Leaflet (biblioteca que não é mais carregada) e nunca eram chamados. Menos código = site mais leve.

  async function iniciarMapa() {
    if (estado.mapa) return estado.mapa;

    var maps = await mapaCarregando;
    if (!maps) {
      feedback(
        'Não foi possível carregar o mapa do Google. Verifique a sua conexão e se a chave da API está ativa.',
        'erro'
      );
      return null;
    }

    estado.mapa = new maps.Map(el.mapa, {
      center: { lat: -23.5505, lng: -46.6333 },
      zoom: 12,
      scrollwheel: false,
      zoomControl: true,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false,
      gestureHandling: 'cooperative'
    });

    // Guarda os elementos criados para limpar o mapa a cada nova busca.
    estado.marcadores = [];
    estado.marcadorPorId = {};
    estado.umaInfoWindow = new maps.InfoWindow();

    return estado.mapa;
  }

  async function desenharMapa(usuario, lista) {
    var mapa = await iniciarMapa();
    if (!mapa) return;

    // Limpa tudo do mapa anterior.
    estado.marcadores.forEach(function (m) { m.setMap(null); });
    estado.marcadores = [];
    estado.marcadorPorId = {};
    if (estado.circuloUsuario) {
      estado.circuloUsuario.setMap(null);
      estado.circuloUsuario = null;
    }
    if (estado.linhaRota) {
      estado.linhaRota.setMap(null);
      estado.linhaRota = null;
    }
    estado.tokenLinha = (estado.tokenLinha || 0) + 1; // NOVO: ignora linha de uma busca anterior que ainda esteja carregando

    var maps = google.maps;
    var posUsuario = { lat: usuario.lat, lng: usuario.lng };

    /* Area de incerteza da localizacao (o CEP nao aponta uma casa exata). */
    var raio = usuario.aproximado ? CFG.raioIncertezaCepMetros : (usuario.precisao || 400);
    estado.circuloUsuario = new maps.Circle({
      center: posUsuario,
      radius: raio,
      strokeColor: '#347271',
      strokeWeight: 2,
      strokeOpacity: 0.9,
      fillColor: '#347271',
      fillOpacity: 0.12,
      map: mapa
    });

    // Marcador da região do usuário.
    var svgUsuario =
      '<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 26 26">' +
      '<circle cx="13" cy="13" r="11" fill="#347271"/>' +
      '</svg>';
    var iconeUsuario = {
      url: 'data:image/svg+xml;utf8,' + encodeURIComponent(svgUsuario),
      scaledSize: new maps.Size(26, 26),
      anchor: new maps.Point(13, 13)
    };
    var marcadorUsuario = new maps.Marker({
      position: posUsuario,
      icon: iconeUsuario,
      title: 'Sua região aproximada',
      map: mapa,
      clickable: false
    });
    estado.marcadores.push(marcadorUsuario);
    marcadorUsuario.addListener('click', function () {
      estado.umaInfoWindow.setContent('<b>Sua região aproximada</b><br>' + escaparHtml(usuario.endereco || 'Local estimado'));
      estado.umaInfoWindow.setPosition(posUsuario);
      estado.umaInfoWindow.open(mapa);
    });

    var bounds = new maps.LatLngBounds();
    bounds.extend(posUsuario);

    lista.forEach(function (ponto, indice) {
      var destaque = indice === 0;
      var pos = { lat: ponto.lat, lng: ponto.lng };
      bounds.extend(pos);

      // Pino numerado (mesmo desenho do Leaflet, agora como ícone do Google Maps).
      var cor = destaque ? '#E35F1E' : '#347271';
      var svgIcone =
        '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="40" viewBox="0 0 30 40">' +
        '<path d="M15 0C6.7 0 0 6.7 0 15c0 10.5 15 25 15 25s15-14.5 15-25C30 6.7 23.3 0 15 0z" fill="' + cor + '"/>' +
        '<circle cx="15" cy="15" r="9.5" fill="#FFFFFF"/>' +
        (destaque ? '' : '<text x="15" y="20" font-family="Arial,sans-serif" font-size="14" font-weight="bold" fill="' + cor + '" text-anchor="middle" dominant-baseline="middle">' + (indice + 1) + '</text>') +
        '</svg>';
      var icone = {
        url: 'data:image/svg+xml;utf8,' + encodeURIComponent(svgIcone),
        scaledSize: new maps.Size(30, 40),
        anchor: new maps.Point(15, 40)
      };

      var marcador = new maps.Marker({
        position: pos,
        icon: icone,
        title: ponto.nome,
        map: mapa
      });
      estado.marcadores.push(marcador);
      estado.marcadorPorId[ponto.id] = marcador;

      var conteudo =
        '<b>' + escaparHtml(ponto.nome) + '</b>' +
        escaparHtml(montarEndereco(ponto)) + '<br>' +
        // MUDANÇA: no balão do mapa, o tempo de carro só aparece se MOSTRAR_TEMPO_CARRO for true (hoje fica só a distância).
        formatarDistancia(ponto.distancia) + (MOSTRAR_TEMPO_CARRO && ponto.porRota ? ' · ' + formatarTempo(ponto.minutos) + ' de carro' : '') + // distância (m ou km) + tempo de carro opcional
        
        (destaque ? '<br><strong>Ponto mais próximo</strong>' : '');
      marcador.addListener('click', (function (c, p) {
        return function () {
          estado.umaInfoWindow.setContent(c);
          estado.umaInfoWindow.setPosition(p);
          estado.umaInfoWindow.open(mapa);
        };
      })(conteudo, pos));
    });

    /* Linha ligando a sua regiao ao ponto mais proximo: segue as ruas (caminho mais rapido de carro). */
    if (lista.length) {
      var tokenDaLinha = estado.tokenLinha;
      var posDestino = { lat: lista[0].lat, lng: lista[0].lng };
      var desenharLinha = function (caminho) {
        if (tokenDaLinha !== estado.tokenLinha) return; // outra busca ja comecou: descarta
        if (estado.linhaRota) estado.linhaRota.setMap(null);
        estado.linhaRota = new maps.Polyline({
          path: caminho,
          strokeColor: '#E35F1E',
          strokeWeight: 4,
          strokeOpacity: 0.85,
          map: mapa
        });
      };
      buscarCaminhoDaRua(usuario, lista[0]).then(function (caminho) {
        // Liga as pontas ao marcador do usuario e ao marcador do ponto (a rota comeca na rua mais proxima de cada um).
        desenharLinha([posUsuario].concat(caminho, [posDestino]));
      }).catch(function (e) {
        // Servico de rotas fora do ar: volta para a linha reta, como antes.
        if (window.console) console.warn('EcoPatas: nao consegui desenhar o caminho pelas ruas, usando linha reta ->', e && e.message ? e.message : e);
        desenharLinha([posUsuario, posDestino]);
      });
    }

    mapa.fitBounds(bounds);
    // Mantém o zoom máximo em 14 (equivalente ao maxZoom anterior do Leaflet).
    if (mapa.getZoom() > 14) {
      mapa.setZoom(14);
    }
  }

  async function centralizarEm(id) {
    if (!estado.mapa) {
      await iniciarMapa();
      if (!estado.mapa) return;
    }

    for (var i = 0; i < estado.ordenados.length; i++) {
      if (estado.ordenados[i].id === id) {
        var pos = { lat: estado.ordenados[i].lat, lng: estado.ordenados[i].lng };
        estado.mapa.setCenter(pos);
        estado.mapa.setZoom(16);
        if (el.mapa.scrollIntoView) {
          el.mapa.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        // Abre o balão do ponto ao centralizar.
        var marcador = estado.marcadorPorId[id];
        if (marcador) {
          google.maps.event.trigger(marcador, 'click');
        }
        return;
      }
    }
  }

  /* ========================================================================
     MAPA DO ESTADO (o desenho que acompanha o resultado da busca)
     ====================================================================== */

  // Põe o pino laranja no lugar do estado onde caiu a região do CEP e escreve
  // o nome da cidade ao lado. Se o CEP for de fora de São Paulo, esconde o pino
  // em vez de marcá-lo num lugar errado do desenho.
  function desenharNoEstado(usuario) {
    // Se a página não tiver o bloco do estado, não há o que desenhar.
    if (!el.estadoBloco || !el.estadoPin) return;

    // Converte a latitude/longitude reais em um ponto x/y do desenho.
    var ponto = pontoNoEstado(usuario.lat, usuario.lng);

    // O pino só faz sentido dentro da área do desenho (0..640 no x, 0..429 no y).
    var dentroDoDesenho = ponto.x >= 0 && ponto.x <= MAPA_ESTADO.largura &&
                          ponto.y >= 0 && ponto.y <= MAPA_ESTADO.altura;

    // Move o pino laranja para a posição calculada.
    el.estadoPin.setAttribute('cx', ponto.x);
    el.estadoPin.setAttribute('cy', ponto.y);

    // O círculo pulsante acompanha o pino, um pouco maior que ele.
    if (el.estadoHalo) {
      el.estadoHalo.setAttribute('cx', ponto.x);
      el.estadoHalo.setAttribute('cy', ponto.y);
    }

    // A classe "fora" é o que faz o CSS esconder o pino quando o CEP não é de SP.
    el.estadoBloco.classList.toggle('fora', !dentroDoDesenho);

    // Descobre o nome da cidade a partir do endereço que veio da consulta do CEP.
    var cidade = nomeDaCidade(usuario.endereco);

    // Texto principal: a cidade encontrada ou o aviso de que o CEP é de outro estado.
    if (el.estadoCidade) {
      el.estadoCidade.textContent = dentroDoDesenho
        ? (cidade || 'Sua região aproximada')
        : 'CEP fora do estado de São Paulo';
    }

    // Frase de apoio, lembrando que a posição no desenho é uma aproximação.
    if (el.estadoLegenda) {
      el.estadoLegenda.textContent = dentroDoDesenho
        ? 'O pino laranja mostra, por aproximação, onde cai o CEP informado dentro do estado.'
        : 'Os pontos continuam valendo: as distâncias são calculadas mesmo quando o CEP é de outro estado.';
    }
  }

  /* ========================================================================
     NOVO: MAPA REDONDO DO HERO (Google Maps básico, mesma chave do projeto)
     ====================================================================== */

  // Guarda o mapa redondo depois de criado (começa vazio).
  var mapaHero = null;
  // Guarda o marcador laranja da região do usuário no mapa redondo.
  var marcadorUsuarioHero = null;
  // MUDANÇA: lista de REGIÕES do mapa redondo (js/regioes.js); é independente da lista de pontos de coleta.
  var REGIOES = Array.isArray(window.ECOPATAS_REGIOES) ? window.ECOPATAS_REGIOES : [];
  // NOVO: um único balão de informação reaproveitado por todas as regiões (mais leve que um balão por marcador).
  var balaoRegiao = null;

  // Cria o mapa redondo e espalha um marcador para cada REGIÃO (e não mais para cada ponto de coleta).
  async function iniciarMapaHero() {
    // Se a caixa do mapa não existir no HTML, não há o que desenhar.
    if (!el.mapaHero) return;
    // Espera a API do Google Maps terminar de carregar (a mesma promessa usada pelo mapa dos resultados).
    var maps = await mapaCarregando;
    // Se a API falhou, sai sem quebrar o site (a moldura fica só com a cor de fundo).
    if (!maps) return;
    // Cria o mapa dentro da caixa redonda.
    mapaHero = new maps.Map(el.mapaHero, {
      // Centro inicial: meio do estado de São Paulo (o fitBounds abaixo reajusta).
      center: { lat: -22.3, lng: -48.7 },
      // Zoom inicial que mostra o estado inteiro.
      zoom: 6,
      // Mapa básico: desliga todos os botões e controles extras do Google.
      disableDefaultUI: true,
      // Evita que a rolagem da página fique "presa" no mapa (precisa de Ctrl ou dois dedos).
      gestureHandling: 'cooperative',
      // Desliga o clique nos ícones de lugares do Google (deixa o mapa limpo).
      clickableIcons: false
    // Fecha as opções do mapa.
    });
    // NOVO: cria o balão (InfoWindow) que mostra o nome e a descrição da região clicada.
    balaoRegiao = new maps.InfoWindow();
    // Cria uma "caixa" que vai crescer até caber todas as regiões.
    var limites = new maps.LatLngBounds();
    // MUDANÇA: para cada REGIÃO cadastrada em regioes.js...
    REGIOES.forEach(function (regiao) {
      // ...monta a posição dela.
      var pos = { lat: regiao.lat, lng: regiao.lng };
      // ...aumenta a caixa para incluir essa posição.
      limites.extend(pos);
      // ...e desenha um marcador teal cheio com borda branca (diferente das bolinhas do mapa de resultados).
      var marcador = new maps.Marker({
        // Onde o marcador fica.
        position: pos,
        // Em qual mapa ele aparece.
        map: mapaHero,
        // Texto que aparece ao passar o mouse.
        title: regiao.nome,
        // Desenho: círculo do próprio Google, teal da marca com borda branca (mesmas cores do site).
        icon: { path: maps.SymbolPath.CIRCLE, scale: 7, fillColor: '#347271', fillOpacity: 1, strokeColor: '#FFFFFF', strokeWeight: 2 }
      // Fecha o marcador.
      });
      // NOVO: ao clicar no marcador, mostra o balão com nome e descrição da região.
      marcador.addListener('click', function () {
        // Escreve o conteúdo do balão (escaparHtml protege contra caracteres especiais).
        balaoRegiao.setContent('<b>' + escaparHtml(regiao.nome) + '</b><br>' + escaparHtml(regiao.descricao || ''));
        // Abre o balão grudado no marcador clicado.
        balaoRegiao.open(mapaHero, marcador);
      // Fecha o ouvinte de clique.
      });
    // Fecha o forEach das regiões.
    });
    // Se existir alguma região, enquadra o mapa para mostrar todas (24 = margem em pixels).
    if (REGIOES.length) mapaHero.fitBounds(limites, 24);
  // Fecha a função iniciarMapaHero.
  }

  // Coloca uma bolinha laranja no mapa redondo mostrando onde a pessoa buscou.
  function marcarUsuarioNoHero(usuario) {
    // Se o mapa redondo ainda não existe (API não carregou), não faz nada.
    if (!mapaHero) return;
    // Se já havia uma bolinha laranja de uma busca anterior, remove do mapa.
    if (marcadorUsuarioHero) marcadorUsuarioHero.setMap(null);
    // Cria a bolinha laranja na posição da busca.
    marcadorUsuarioHero = new google.maps.Marker({
      // Posição da pessoa (CEP ou GPS).
      position: { lat: usuario.lat, lng: usuario.lng },
      // Mapa onde ela aparece.
      map: mapaHero,
      // Texto ao passar o mouse.
      title: 'Sua região aproximada',
      // zIndex alto: fica por cima das bolinhas verdes.
      zIndex: 999,
      // Desenho: círculo laranja da marca com borda branca.
      icon: { path: google.maps.SymbolPath.CIRCLE, scale: 8, fillColor: '#E35F1E', fillOpacity: 1, strokeColor: '#FFFFFF', strokeWeight: 3 }
    // Fecha o marcador.
    });
  // Fecha a função marcarUsuarioNoHero.
  }

  /* ========================================================================
     FLUXO PRINCIPAL DA BUSCA
     ====================================================================== */

  function definirCarregando(ativo, texto) {
    if (el.btnBuscar) {
      el.btnBuscar.disabled = ativo;
      el.btnBuscar.textContent = ativo ? 'Buscando...' : 'Buscar ponto';
    }
    if (el.input) el.input.setAttribute('aria-busy', ativo ? 'true' : 'false');
    if (ativo && texto) feedback(texto, 'info');
  }

  function mensagemDeErro(erro) {
    var texto = (erro && erro.message) || '';

    if (texto.indexOf('não encontrado') !== -1) {
      return 'CEP não encontrado. Confira os 8 números e tente novamente.';
    }
    if (texto.indexOf('não localizado') !== -1) {
      return 'Não conseguimos localizar esse endereço no mapa. Tente outro CEP da mesma região.';
    }
    // NOVO: se o navegador sabe que está sem internet, diz isso; senão, o problema está nos serviços de CEP (e não na conexão da pessoa).
    if (window.navigator && window.navigator.onLine === false) {
      return 'Você parece estar sem internet. Verifique a conexão e tente de novo.';
    }
    // Serviços de CEP fora do ar ou lentos: sugere tentar de novo ou usar a localização.
    return 'Não foi possível consultar o CEP agora. Tente novamente em instantes ou use a sua localização atual.';
  }

  function atualizarResumo(usuario, lista, proximo) {
    if (!el.resumo) return;

    var referencia = usuario.cep
      ? 'CEP ' + escaparHtml(formatarCep(usuario.cep))
      : 'sua localização atual';

    el.resumo.innerHTML = 'Buscamos a partir do <strong>' + referencia + '</strong>' +
      (usuario.endereco ? ' — ' + escaparHtml(usuario.endereco) : '') +
      '. Encontramos <strong>' + lista.length + '</strong> ' +
      (lista.length === 1 ? 'ponto de coleta' : 'pontos de coleta') +
      ' e o mais próximo está a <strong>' + formatarDistancia(proximo.distancia) +
      // MUDANÇA: a frase "pelo caminho mais rápido de carro (cerca de X min)" só aparece se MOSTRAR_TEMPO_CARRO for true.
      '</strong>' + (MOSTRAR_TEMPO_CARRO && proximo.porRota ? ' pelo caminho mais rápido de carro (cerca de ' + formatarTempo(proximo.minutos) + ')' : '') + '.'; // fecha o resumo da busca com ponto final
  }

  async function aplicarBusca(usuario) {
    estado.usuario = usuario;

    // NOVO: marca a região da busca no mapa redondo do topo da página.
    marcarUsuarioNoHero(usuario);

    // Marca no desenho do estado onde caiu a região desta busca.
    desenharNoEstado(usuario);

    if (!PONTOS.length) {
      el.resultado.hidden = false;
      el.destaque.innerHTML = '<p class="empty-state">Nenhum ponto de coleta cadastrado ainda. ' +
        'Adicione registros em <code>js/pontos.js</code> para que a busca mostre resultados.</p>';
      el.lista.innerHTML = '';
      el.listaVazia.hidden = true;
      if (el.resumo) el.resumo.textContent = '';
      return;
    }

    // Calcula a lista completa: quem aceita os itens marcados primeiro, os demais depois (já marcados com "aceita").
    await carregarRotas(usuario); // NOVO: distância pelo caminho mais rápido (se falhar, segue em linha reta)
    var lista = ordenarPorDistancia(usuario, estado.materiaisAtivos);
    // Guarda a lista na memória da aplicação (o botão "Ver no mapa" consulta ela).
    estado.ordenados = lista;
    // Separa só os pontos que recebem todos os itens marcados (sem filtro, são todos).
    var aceitos = lista.filter(function (ponto) { return ponto.aceita; });
    // Atualiza a frase do filtro com a quantidade de pontos que aceitam.
    atualizarStatusFiltro(aceitos);
    // Garante que a seção de resultados esteja visível.
    el.resultado.hidden = false;
    // Desenha a lista inteira: quem não recebe os itens aparece translúcido.
    renderLista(lista, usuario);

    // Se nenhum ponto recebe todos os itens marcados...
    if (!aceitos.length) {
      // ...o cartão de destaque explica a situação em vez de ficar vazio.
      el.destaque.innerHTML = '<p class="empty-state">Nenhum ponto desta busca aceita todos os itens ' +
        'marcados juntos. Desmarque algum item ou use "Limpar filtro".</p>';
      // Limpa o resumo, que não faz sentido sem resultado.
      if (el.resumo) el.resumo.textContent = '';
      // Desenha o mapa só com a região da pessoa, sem pinos.
      await desenharMapa(usuario, []);
      // Termina aqui.
      return;
    // Fecha o if de "nenhum aceita".
    }

    // Escreve o resumo usando só os pontos que aceitam.
    atualizarResumo(usuario, aceitos, aceitos[0]);
    // O cartão grande mostra o ponto mais próximo ENTRE os que aceitam.
    renderDestaque(aceitos[0], usuario);
    // O mapa mostra apenas os pontos que aceitam.
    await desenharMapa(usuario, aceitos);
  }

  function atualizarUrl(cep) {
    if (!window.history || !window.history.replaceState) return;
    try {
      window.history.replaceState(null, '', window.location.pathname + '?cep=' + cep + '#resultado');
    } catch (erro) {
      /* navegadores bloqueiam replaceState em arquivos locais (file://) */
    }
  }

  function cepDaUrl() {
    var encontrado = /[?&]cep=(\d{8})/.exec(window.location.search);
    return encontrado ? encontrado[1] : '';
  }

  function buscarPorCep(cep) {
    if (!/^\d{8}$/.test(cep)) {
      if (el.campo) el.campo.classList.add('is-erro');
      feedback('Digite um CEP com 8 números (ex.: 01001-000).', 'erro');
      return;
    }

    if (el.campo) el.campo.classList.remove('is-erro');
    definirCarregando(true, 'Localizando o CEP ' + formatarCep(cep) + '...');

    localizarPorCep(cep).then(async function (usuario) {
      usuario.aproximado = true;
      definirCarregando(false);
      feedback('CEP localizado: ' + escaparHtml(usuario.endereco || formatarCep(cep)), 'ok');
      await aplicarBusca(usuario);
      atualizarUrl(cep);

      if (el.resultado.scrollIntoView) {
        el.resultado.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }).catch(function (erro) {
      definirCarregando(false);
      feedback(mensagemDeErro(erro), 'erro');
    });
  }

  // NOVO: traduz o código de erro do navegador em uma mensagem que diz o que fazer.
  function mensagemErroGeo(erro) {
    // Código 1 = a pessoa (ou o navegador) negou a permissão de localização.
    if (erro && erro.code === 1) {
      // Abrir o index.html direto do disco (file://) faz o navegador bloquear a localização sem nem perguntar.
      if (location.protocol === 'file:') return 'O navegador bloqueia a localização em arquivos abertos direto do computador. Abra o site pelo Live Server (ou publicado em https) ou informe o CEP.';
      // Caso comum: permissão negada. Explica onde liberar.
      return 'A permissão de localização foi negada. Clique no cadeado ao lado do endereço do site, permita a "Localização" e toque no botão de novo — ou informe o CEP.';
    }
    // Código 2 = o aparelho não conseguiu descobrir onde está (GPS/Wi-Fi/rede indisponíveis).
    if (erro && erro.code === 2) return 'O aparelho não conseguiu descobrir a sua posição agora. Ligue o GPS/Wi-Fi e tente de novo — ou informe o CEP.';
    // Código 3 = demorou demais.
    if (erro && erro.code === 3) return 'A localização demorou demais para responder. Tente de novo em um lugar com melhor sinal — ou informe o CEP.';
    // Qualquer outro caso.
    return 'Não foi possível obter a sua localização. Informe o CEP para continuar.';
  }

  // NOVO: transforma o getCurrentPosition (que usa callbacks) em uma Promise, para podermos usar await.
  function pedirPosicao(opcoes) {
    return new Promise(function (resolver, rejeitar) {
      // Sucesso chama resolver; erro chama rejeitar.
      navigator.geolocation.getCurrentPosition(resolver, rejeitar, opcoes);
    });
  }

  // CORRIGIDO: botão "Usar minha localização atual".
  // Antes: uma única tentativa de 10 s com precisão baixa e uma mensagem de erro igual para tudo (e erros dentro do callback sumiam).
  // Agora: confere o ambiente, tenta o GPS (precisão alta) e, se falhar por sinal/tempo, tenta de novo pela rede; cada erro tem sua mensagem.
  async function usarLocalizacaoAtual() {
    // Navegador sem suporte a geolocalização.
    if (!navigator.geolocation) {
      feedback('O seu navegador não oferece localização automática. Informe o CEP.', 'erro');
      return;
    }
    // Páginas http:// comuns (fora do localhost) são bloqueadas pelos navegadores: avisa o motivo real.
    if (window.isSecureContext === false) {
      feedback('A localização só funciona em página segura (https:// ou localhost). Publique o site em https ou use o Live Server — ou informe o CEP.', 'erro');
      return;
    }
    // Evita cliques repetidos enquanto espera a resposta.
    if (el.btnGeo) el.btnGeo.disabled = true;
    definirCarregando(true, 'Obtendo a sua localização... se o navegador perguntar, toque em "Permitir".');

    var posicao = null;
    try {
      // 1ª tentativa: GPS/alta precisão, sem usar posição guardada (maximumAge 0), até 15 s.
      posicao = await pedirPosicao({ enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
    } catch (erro1) {
      // Se foi negado (código 1) não adianta tentar de novo: mostra a mensagem e para.
      if (erro1 && erro1.code === 1) {
        definirCarregando(false);
        if (el.btnGeo) el.btnGeo.disabled = false;
        feedback(mensagemErroGeo(erro1), 'erro');
        return;
      }
      try {
        // 2ª tentativa: precisão baixa (Wi-Fi/rede), mais rápida em desktops; aceita posição de até 5 min atrás.
        posicao = await pedirPosicao({ enableHighAccuracy: false, timeout: 20000, maximumAge: 300000 });
      } catch (erro2) {
        definirCarregando(false);
        if (el.btnGeo) el.btnGeo.disabled = false;
        feedback(mensagemErroGeo(erro2), 'erro');
        return;
      }
    }

    // Aqui já temos a posição: monta o "usuario" no mesmo formato usado pela busca por CEP.
    var usuario = {
      lat: posicao.coords.latitude,
      lng: posicao.coords.longitude,
      cep: '',
      endereco: '',
      aproximado: false,
      precisao: posicao.coords.accuracy || 400,
      origem: 'GPS do dispositivo'
    };

    definirCarregando(false);
    if (el.btnGeo) el.btnGeo.disabled = false;
    feedback('Localização obtida pelo dispositivo (precisão de aproximadamente ' + Math.round(usuario.precisao) + ' m).', 'ok');

    // NOVO: try/catch para que um erro ao desenhar o resultado apareça na tela em vez de sumir em silêncio.
    try {
      await aplicarBusca(usuario);
    } catch (erro3) {
      feedback('Localizamos você, mas houve um erro ao montar o resultado. Recarregue a página e tente de novo.', 'erro');
      return;
    }

    // Rola a página até o resultado.
    if (el.resultado.scrollIntoView) el.resultado.scrollIntoView({ behavior: 'smooth', block: 'start' });

    // Em segundo plano, descobre o endereço da posição (só para o texto do resumo).
    geocodificarReverso(usuario.lat, usuario.lng).then(function (endereco) {
      if (!endereco) return;
      usuario.endereco = endereco;
      var aceitosGeo = estado.ordenados.filter(function (ponto) { return ponto.aceita; });
      if (aceitosGeo.length) atualizarResumo(usuario, aceitosGeo, aceitosGeo[0]);
    });
  }

  /* ========================================================================
     NOVO: POSIÇÃO EXATA DE CADA PONTO PELO CEP (latitude/longitude)
     ====================================================================== */

  // Chave e validade do cache guardado no navegador (assim cada CEP é consultado só uma vez a cada 30 dias).
  var CHAVE_CACHE_CEP = 'ecopatas_coords_cep_v1';
  var VALIDADE_CACHE_MS = 30 * 24 * 60 * 60 * 1000;
  // Se a coordenada do CEP cair a mais de 25 km da posição reserva do ponto, ela é descartada (protege contra CEP errado).
  var TOLERANCIA_KM = 25;

  // Lê o cache (devolve {} se não existir ou se o navegador bloquear o armazenamento).
  function lerCacheCep() {
    try {
      var obj = JSON.parse(localStorage.getItem(CHAVE_CACHE_CEP) || '{}');
      return obj && typeof obj === 'object' ? obj : {};
    } catch (e) { return {}; }
  }
  // Grava o cache (se falhar, tudo continua funcionando, só sem guardar).
  function gravarCacheCep(cache) {
    try { localStorage.setItem(CHAVE_CACHE_CEP, JSON.stringify(cache)); } catch (e) { /* sem armazenamento: ignora */ }
  }

  // Aplica lat/lng de um CEP a todos os pontos que usam esse CEP. Devolve true se algum ponto mudou.
  function aplicarCoordenadaDoCep(cep, lat, lng) {
    var mudou = false;
    PONTOS.forEach(function (ponto) {
      // Só mexe em pontos deste CEP e com coordenada plausível (perto da posição reserva).
      if (soDigitos(ponto.cep) !== cep) return;
      if (!isFinite(lat) || !isFinite(lng)) return;
      if (distanciaKm(lat, lng, ponto.lat, ponto.lng) > TOLERANCIA_KM) return;
      ponto.lat = lat; ponto.lng = lng; ponto.refinado = true; mudou = true;
    });
    return mudou;
  }

  // REMOVIDO: atualizarMarcadoresHero. O mapa redondo agora usa regiões fixas, então não precisa mais mover marcadores após o refino por CEP.

  // Consulta (poucas por vez) os CEPs ainda desconhecidos e atualiza os pontos.
  async function refinarPontosPorCep() {
    var cache = lerCacheCep();
    var agora = Date.now();
    var mudou = false;
    var fila = [];
    var vistos = {};
    // Passo 1: usa o que já está no cache e separa os CEPs que faltam.
    PONTOS.forEach(function (ponto) {
      var cep = soDigitos(ponto.cep);
      if (cep.length !== 8 || vistos[cep]) return;
      vistos[cep] = true;
      var guardado = cache[cep];
      if (guardado && agora - guardado.t < VALIDADE_CACHE_MS) {
        if (guardado.lat != null && aplicarCoordenadaDoCep(cep, guardado.lat, guardado.lng)) mudou = true;
      } else {
        fila.push(cep);
      }
    });
    // Passo 2: consulta a BrasilAPI, 4 CEPs ao mesmo tempo (leve para o navegador e para a API).
    var parar = false;
    async function trabalhador() {
      while (fila.length && !parar) {
        var cep = fila.shift();
        try {
          var dados = await consultarBrasilApi(cep);
          var c = dados.location && dados.location.coordinates;
          var lat = c ? parseFloat(c.latitude) : NaN;
          var lng = c ? parseFloat(c.longitude) : NaN;
          // Guarda o resultado (ou "sem coordenadas") para não perguntar de novo.
          cache[cep] = isFinite(lat) && isFinite(lng) ? { lat: lat, lng: lng, t: Date.now() } : { t: Date.now() };
          if (aplicarCoordenadaDoCep(cep, lat, lng)) mudou = true;
        } catch (erro) {
          var msg = (erro && erro.message) || '';
          // CEP inexistente: guarda a falha. Limite de uso (429): para por hoje. Outros erros (rede): tenta na próxima visita.
          if (msg.indexOf('não encontrado') !== -1 || msg.indexOf('(404)') !== -1) cache[cep] = { t: Date.now() };
          if (msg.indexOf('(429)') !== -1) parar = true;
        }
      }
    }
    await Promise.all([trabalhador(), trabalhador(), trabalhador(), trabalhador()]);
    gravarCacheCep(cache);
    // Passo 3: se algo mudou, refaz a busca atual (a ordem por distância pode mudar). MUDANÇA: não mexe mais no mapa redondo.
    if (mudou) {
      if (estado.usuario) await aplicarBusca(estado.usuario);
    }
  }

  // Espera a página ficar ociosa (ou 1,5 s) para não competir com o carregamento inicial.
  function agendarRefinoPorCep() {
    // NOVO: se refinarPorCep estiver desligado (padrão), não consulta nenhum CEP e as coordenadas de coordenadas.js ficam como você escreveu.
    if (!CFG.refinarPorCep) return;
    var iniciar = function () { refinarPontosPorCep().catch(function () { /* falha de rede: mantém posições reserva */ }); };
    if (window.requestIdleCallback) window.requestIdleCallback(iniciar, { timeout: 3000 });
    else setTimeout(iniciar, 1500);
  }

  // NOVO (recomendado, uma única vez): no console do navegador (F12), digite ecopatasExportarCoordenadas().
  // Ele escreve o conteúdo COMPLETO de um js/coordenadas.js novo, com a posição de cada ponto achada pelo CEP.
  // Colando esse conteúdo no arquivo, o site deixa de consultar os CEPs dos pontos antigos: abre mais leve e rápido para todos.
  window.ecopatasExportarCoordenadas = function () {
    // Sem o leitor da planilha não há chave por CEP: não dá para exportar.
    if (!PLANILHA) return 'js/planilha.js não carregou.';
    // Posições achadas pelo CEP neste navegador.
    var cache = lerStorage(CHAVE_CACHE_COORDS, {});
    // Pontos escritos em js/pontos.js (são os "pontos antigos", que ficam em coordenadas.js).
    var pontos = Array.isArray(window.ECOPATAS_PONTOS) ? window.ECOPATAS_PONTOS : [];
    // Nomes dos pontos que ainda não têm posição pelo CEP.
    var faltam = [];
    // Uma linha por ponto, no mesmo formato de js/coordenadas.js.
    var linhas = pontos.map(function (ponto) {
      // Posição achada pelo CEP (se houver).
      var c = cache[PLANILHA.chaveDoPonto(ponto)];
      var pos = c && c.lat != null ? c : null;
      // Sem posição pelo CEP: anota o nome e mantém a posição antiga, para não perder o ponto.
      if (!pos) { faltam.push(ponto.nome); pos = COORDENADAS[ponto.id]; }
      // Sem nenhuma posição: pula o ponto.
      if (!pos) return null;
      // Linha pronta: id, latitude, longitude e o nome como lembrete.
      return "  '" + ponto.id + "': { lat: " + Number(pos.lat).toFixed(6) + ', lng: ' + Number(pos.lng).toFixed(6) + ' }, // ' + ponto.nome;
    // Descarta os pontos sem posição.
    }).filter(Boolean);
    // Arquivo completo. A marca ORIGEM = 'cep' diz ao site que estas posições já vieram dos CEPs (só vale se nenhum ponto ficou faltando).
    var texto = "/* EcoPatas - COORDENADAS DOS PONTOS (geradas a partir dos CEPs por ecopatasExportarCoordenadas()).\n" +
      "   Chave = id do ponto em js/pontos.js. Para refazer: abra o site, espere terminar e rode o comando de novo. */\n\n" +
      "// Marca: 'cep' = posições vindas dos CEPs (o site não precisa consultá-los de novo). 'manual' = ainda há pontos sem CEP resolvido.\n" +
      "window.ECOPATAS_COORDENADAS_ORIGEM = '" + (faltam.length ? 'manual' : 'cep') + "';\n\n" +
      "window.ECOPATAS_COORDENADAS = {\n" + linhas.join('\n') + '\n};\n';
    // Mostra no console e tenta copiar para a área de transferência (se o navegador permitir).
    console.log(texto);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).catch(function () { /* sem permissão: copie do console */ });
    // Mensagem final: diz se já dá para usar ou se é melhor esperar.
    return faltam.length
      ? 'Ainda faltam ' + faltam.length + ' pontos pelo CEP (' + faltam.slice(0, 5).join(', ') + (faltam.length > 5 ? '...' : '') + '). Espere o site terminar e rode de novo.'
      : 'Pronto: ' + linhas.length + ' pontos pelo CEP. O texto foi copiado (ou copie do console) e cole em js/coordenadas.js, substituindo tudo.';
  // Fecha ecopatasExportarCoordenadas.
  };

  /* ========================================================================
     NOVO: CONFERIR A POSIÇÃO DOS PONTOS COM O GOOGLE (endereço completo, com número)
     Por que: o CEP só localiza a RUA; pontos em ruas compridas podem ficar a centenas de metros do lugar certo.
     O Google acha o ENDEREÇO COM NÚMERO e diz o quão preciso foi (ROOFTOP = no prédio; RANGE_INTERPOLATED = no número da rua).
     Como usar (uma vez, e de novo quando cadastrar pontos novos): abra o site, espere o mapa aparecer, aperte F12,
     aba Console, e digite  ecopatasConferirComGoogle()  (ou ecopatasConferirComGoogle(200) para mudar o limite em metros).
     Ele mostra uma tabela com os pontos que estão a mais de 200 m do que o Google achou e copia um js/coordenadas.js novo.
     ====================================================================== */
  window.ecopatasConferirComGoogle = async function (limiarMetros) {
    var limiar = Number(limiarMetros) || 200; // diferença (em metros) a partir da qual o ponto é considerado fora do lugar
    if (!(window.google && google.maps)) return 'O Google Maps ainda não carregou. Espere o mapa aparecer e tente de novo.';
    try { if (google.maps.importLibrary) await google.maps.importLibrary('geocoding'); } catch (e) { /* segue: Geocoder antigo */ }
    if (!google.maps.Geocoder) return 'O Geocoder do Google não está disponível neste carregamento do mapa.';
    var geocoder = new google.maps.Geocoder();
    var pontos = Array.isArray(window.ECOPATAS_PONTOS) ? window.ECOPATAS_PONTOS : [];
    var esperar = function (ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); };
    var consultar = function (endereco) {
      return new Promise(function (ok) {
        geocoder.geocode({ address: endereco, componentRestrictions: { country: 'BR' }, region: 'br' }, function (res, status) { ok({ res: res, status: status }); });
      });
    };
    var tabela = [], linhas = [], aConferir = [], aplicados = 0, mantidos = 0, negado = false;

    for (var i = 0; i < pontos.length; i++) {
      var p = pontos[i];
      var atual = COORDENADAS[p.id];
      var texto = [p.endereco, p.bairro, p.cidade + ' - ' + p.uf, p.cep, 'Brasil'].filter(Boolean).join(', ');
      var r = await consultar(texto);
      if (r.status === 'OVER_QUERY_LIMIT') { await esperar(1500); r = await consultar(texto); }
      if (r.status === 'REQUEST_DENIED') { negado = true; break; }
      var g = (r.status === 'OK' && r.res && r.res[0]) ? r.res[0] : null;
      var novo = null, tipo = g ? g.geometry.location_type : r.status, parcial = !!(g && g.partial_match), metros = null;
      if (g) {
        novo = { lat: g.geometry.location.lat(), lng: g.geometry.location.lng() };
        if (atual) metros = Math.round(distanciaKm(atual.lat, atual.lng, novo.lat, novo.lng) * 1000);
      }
      // Só confia no Google quando ele achou o número da rua (ROOFTOP ou RANGE_INTERPOLATED), sem "partial match" e sem pular longe demais (5 km).
      var confiavel = !!(novo && !parcial && (tipo === 'ROOFTOP' || tipo === 'RANGE_INTERPOLATED') && (metros == null || metros < 5000));
      var final = atual;
      var nota = 'mantido';
      if (confiavel && (metros == null || metros > 30)) { final = novo; nota = 'google ' + tipo + (metros != null ? ', mudou ' + metros + ' m' : ''); aplicados++; }
      else { mantidos++; }
      if (!confiavel && (!novo || metros == null || metros > limiar)) aConferir.push(p.nome + ' (' + (parcial ? 'PARTIAL_MATCH' : tipo) + (metros != null ? ', ' + metros + ' m de diferença' : '') + ')');
      if (metros != null && metros > limiar) tabela.push({ ponto: p.nome, 'diferença (m)': metros, precisão_google: parcial ? tipo + ' (parcial)' : tipo, ação: confiavel ? 'trocado pelo Google' : 'CONFERIR à mão' });
      if (final) linhas.push("  '" + p.id + "': { lat: " + Number(final.lat).toFixed(6) + ', lng: ' + Number(final.lng).toFixed(6) + ' }, // ' + p.nome + (nota !== 'mantido' ? ' [' + nota + ']' : ''));
      await esperar(120); // respeita o limite de consultas do Google
    }
    if (negado) return 'O Google recusou (REQUEST_DENIED). No Google Cloud, ative a "Geocoding API" para a chave do site (e confira se a chave aceita este endereço do site). Depois rode de novo.';

    tabela.sort(function (a, b) { return b['diferença (m)'] - a['diferença (m)']; });
    if (tabela.length) console.table(tabela); else console.log('Nenhum ponto está a mais de ' + limiar + ' m do que o Google achou.');
    var arquivo = "/* EcoPatas - COORDENADAS DOS PONTOS (conferidas pelo Google com o endereço completo).\n" +
      "   Chave = id do ponto em js/pontos.js. Para refazer: abra o site, espere o mapa, e rode ecopatasConferirComGoogle() no console. */\n\n" +
      "// Marca: 'cep' = o site confia nestas posições e não consulta os CEPs dos pontos de novo.\n" +
      "window.ECOPATAS_COORDENADAS_ORIGEM = 'cep';\n\n" +
      "window.ECOPATAS_COORDENADAS = {\n" + linhas.join('\n') + '\n};\n';
    console.log(arquivo);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(arquivo).catch(function () { /* copie do console */ });
    if (aConferir.length) console.warn('Pontos para conferir à mão (corrija o endereço/CEP na planilha, ou ajuste lat/lng no coordenadas.js):\n- ' + aConferir.join('\n- '));
    return 'Pronto: ' + aplicados + ' ponto(s) ajustado(s) pelo Google, ' + mantidos + ' mantido(s), ' + aConferir.length + ' para conferir à mão. O novo js/coordenadas.js foi copiado (ou copie do console). Cole em js/coordenadas.js, substituindo tudo.';
  };

  /* ========================================================================
     NOVO: CONFERIR A POSIÇÃO DOS PONTOS SEM GOOGLE (gratuito, usa o OpenStreetMap)
     Procura o endereço COM NÚMERO no OpenStreetMap. Onde ele acha o número, a posição é corrigida sozinha.
     Onde ele só acha a rua (ou nada), o ponto vai para uma lista "a conferir" com links do Google Maps (o site do
     Google Maps, que é grátis) para você ver o lugar certo e copiar a latitude/longitude.
     Como usar: abra o site, espere o mapa, F12 > Console, e digite:   await ecopatasConferirSemGoogle()
     (leva uns 2 a 4 minutos: 1 consulta por segundo, como o OpenStreetMap exige). No fim ele baixa um arquivo
     "ecopatas-conferencia.html" com a lista e copia um js/coordenadas.js novo com as correções automáticas.
     ====================================================================== */
  window.ecopatasConferirSemGoogle = async function (limiarMetros) {
    var limiar = Number(limiarMetros) || 200;
    var pontos = Array.isArray(window.ECOPATAS_PONTOS) ? window.ECOPATAS_PONTOS : [];
    var ajustados = [], conferir = [], linhas = [], confirmados = 0;
    var gmaps = function (consulta) { return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(consulta); };
    // "Rua X, 120 - Loja 2" -> { rua: 'Rua X', numero: '120' }
    var separar = function (endereco) {
      var t = String(endereco || '').split(/\s+-\s+/)[0];
      var m = t.match(/^(.*?)\s*,\s*(\d{1,5})\b/) || t.match(/^(.*?)\s+(\d{1,5})$/);
      return m ? { rua: m[1].trim(), numero: m[2] } : { rua: t.replace(/,?\s*s\/n\s*$/i, '').trim(), numero: '' };
    };

    for (var i = 0; i < pontos.length; i++) {
      var p = pontos[i];
      var atual = COORDENADAS[p.id];
      var sep = separar(p.endereco);
      var achado = null, soRua = null, erro = '';
      try {
        var base = CFG.apiNominatim + 'search?format=json&limit=5&addressdetails=1&countrycodes=br&email=' + encodeURIComponent(CFG.contatoTecnico);
        var consultas = [
          base + '&street=' + encodeURIComponent((sep.numero ? sep.numero + ' ' : '') + sep.rua) + '&city=' + encodeURIComponent(p.cidade),
          base + '&q=' + encodeURIComponent([p.endereco, p.bairro, p.cidade, p.uf, 'Brasil'].filter(Boolean).join(', '))
        ];
        for (var c = 0; c < consultas.length && !achado; c++) {
          var res = await buscarNominatim(consultas[c]);
          var daCidade = (res || []).filter(function (r) { return mesmaCidade(r, p.cidade); });
          // Achou o NÚMERO da rua? (o OpenStreetMap devolve house_number quando conhece o número)
          var comNumero = daCidade.filter(function (r) {
            return sep.numero && r.address && String(r.address.house_number || '').replace(/\D/g, '') === sep.numero;
          })[0];
          if (comNumero) achado = comNumero;
          else if (!soRua && daCidade[0]) soRua = daCidade[0];
        }
      } catch (e) { erro = e && e.message ? e.message : String(e); }

      var exato = !!achado;
      var escolhido = achado || soRua;
      var novo = escolhido ? { lat: parseFloat(escolhido.lat), lng: parseFloat(escolhido.lon) } : null;
      var metros = (novo && atual) ? Math.round(distanciaKm(atual.lat, atual.lng, novo.lat, novo.lng) * 1000) : null;
      var final = atual;
      var nota = '';
      if (exato && novo && (metros == null || (metros > 30 && metros < 5000))) { final = novo; nota = ' [OpenStreetMap com número' + (metros != null ? ', mudou ' + metros + ' m' : '') + ']'; ajustados.push({ nome: p.nome, id: p.id, metros: metros, lat: novo.lat, lng: novo.lng }); }
      else if (exato) { confirmados++; }
      if (!exato) conferir.push({ nome: p.nome, id: p.id, endereco: montarEndereco(p), cep: p.cep, motivo: soRua ? 'só a rua foi achada (sem o número)' : (erro ? 'erro na consulta: ' + erro : 'endereço não encontrado'), lat: final && final.lat, lng: final && final.lng });
      if (final) linhas.push("  '" + p.id + "': { lat: " + Number(final.lat).toFixed(6) + ', lng: ' + Number(final.lng).toFixed(6) + ' }, // ' + p.nome + nota);
      if ((i + 1) % 10 === 0) console.log('EcoPatas: conferidos ' + (i + 1) + ' de ' + pontos.length + '...');
    }

    // ---- Relatório em HTML (baixa sozinho) ----
    var h = function (t) { return escaparHtml(String(t == null ? '' : t)); };
    var linhaConferir = conferir.map(function (x) {
      return '<tr><td><b>' + h(x.nome) + '</b><br><small>' + h(x.id) + '</small></td><td>' + h(x.endereco) + '<br><small>CEP ' + h(x.cep) + '</small></td>' +
        '<td>' + h(x.motivo) + '</td>' +
        '<td><a target="_blank" href="' + h(gmaps(x.endereco + ', ' + (x.cep || ''))) + '">Onde o Google Maps põe este endereço</a><br>' +
        (x.lat != null ? '<a target="_blank" href="' + h(gmaps(x.lat + ',' + x.lng)) + '">Onde o site mostra hoje</a>' : '') + '</td></tr>';
    }).join('\n');
    var linhaAjustados = ajustados.map(function (x) {
      return '<tr><td><b>' + h(x.nome) + '</b></td><td>' + (x.metros != null ? x.metros + ' m' : '—') + '</td><td><a target="_blank" href="' + h(gmaps(x.lat + ',' + x.lng)) + '">ver nova posição</a></td></tr>';
    }).join('\n');
    var html = '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>EcoPatas - conferência de posições</title>' +
      '<style>body{font-family:Arial,sans-serif;margin:24px;color:#222}table{border-collapse:collapse;width:100%;margin:12px 0 32px}td,th{border:1px solid #ccc;padding:8px;text-align:left;vertical-align:top}th{background:#347271;color:#fff}small{color:#666}</style></head><body>' +
      '<h1>Conferência das posições</h1>' +
      '<p>Pontos conferidos: <b>' + pontos.length + '</b> | corrigidos automaticamente: <b>' + ajustados.length + '</b> | já certos (diferença até 30 m): <b>' + confirmados + '</b> | a conferir: <b>' + conferir.length + '</b></p>' +
      '<h2>A conferir à mão (' + conferir.length + ')</h2>' +
      '<p><b>Como corrigir:</b> clique em "Onde o Google Maps põe este endereço" e em "Onde o site mostra hoje". Se estiverem a mais de ' + limiar + ' m um do outro, no Google Maps clique com o <b>botão direito</b> no lugar certo, clique nos números (latitude, longitude) para copiar, e no arquivo <code>js/coordenadas.js</code> troque os dois números da linha do ponto (procure pelo texto cinza abaixo do nome).</p>' +
      '<table><tr><th>Ponto</th><th>Endereço</th><th>Motivo</th><th>Links</th></tr>' + linhaConferir + '</table>' +
      '<h2>Corrigidos automaticamente (' + ajustados.length + ')</h2><table><tr><th>Ponto</th><th>Mudou</th><th>Link</th></tr>' + linhaAjustados + '</table></body></html>';
    try {
      var blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'ecopatas-conferencia.html';
      document.body.appendChild(a); a.click(); a.remove();
    } catch (e) { console.warn('Não consegui baixar o relatório; veja a lista abaixo.', e); }

    var arquivo = "/* EcoPatas - COORDENADAS DOS PONTOS (conferidas com o OpenStreetMap usando o endereço completo).\n" +
      "   Chave = id do ponto em js/pontos.js. Para refazer: abra o site, espere o mapa, e rode ecopatasConferirSemGoogle() no console. */\n\n" +
      "// Marca: 'cep' = o site confia nestas posições e não consulta os CEPs dos pontos de novo.\n" +
      "window.ECOPATAS_COORDENADAS_ORIGEM = 'cep';\n\n" +
      "window.ECOPATAS_COORDENADAS = {\n" + linhas.join('\n') + '\n};\n';
    console.log(arquivo);
    if (conferir.length) console.warn('A conferir à mão:\n- ' + conferir.map(function (x) { return x.nome + ' (' + x.motivo + ')'; }).join('\n- '));
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(arquivo).catch(function () { /* copie do console */ });
    return 'Pronto: ' + ajustados.length + ' corrigido(s) automaticamente, ' + confirmados + ' já certo(s), ' + conferir.length + ' a conferir à mão. O relatório "ecopatas-conferencia.html" foi baixado e o novo js/coordenadas.js foi copiado (ou copie do console).';
  };

  /* ========================================================================
     NOVO: PONTOS EM TEMPO REAL PELA PLANILHA
     O que acontece: o site baixa a planilha, mostra os pontos, descobre sozinho a posição
     (latitude/longitude) dos endereços novos e repete isso de tempos em tempos.
     ====================================================================== */

  // Último texto (CSV) recebido: serve para só refazer a tela quando a planilha realmente mudou.
  var ultimoTextoPlanilha = (lerStorage(CHAVE_CACHE_PLANILHA, null) || {}).texto || '';
  // Trava: impede duas atualizações ao mesmo tempo.
  var planilhaOcupada = false;
  // Hora da última consulta (evita consultar de novo em menos de 30 segundos).
  var ultimaConsultaPlanilha = 0;
  // NOVO: a lista de pontos "crua" mais recente (da planilha ou de js/pontos.js). A tela sempre é refeita a partir dela.
  var listaAtual = null;
  // NOVO: trava própria do trabalho de posicionar pelo CEP (ele pode levar alguns minutos e não deve bloquear a leitura da planilha).
  var posicionando = false;

  // Pausa (em milissegundos). O Nominatim pede no máximo 1 consulta por segundo.
  function esperar(ms) {
    // Devolve uma promessa que se resolve depois do tempo pedido.
    return new Promise(function (resolver) { setTimeout(resolver, ms); });
  // Fecha esperar.
  }

  // A posição está dentro do estado de São Paulo? (protege contra endereço achado no lugar errado)
  function posicaoValida(lat, lng) {
    // Compara com a caixa do estado.
    return isFinite(lat) && isFinite(lng) &&
      lat >= CAIXA_SP.latMin && lat <= CAIXA_SP.latMax && lng >= CAIXA_SP.lngMin && lng <= CAIXA_SP.lngMax;
  // Fecha posicaoValida.
  }

  // Descobre a latitude/longitude de UM ponto novo, sem ninguém digitar números.
  // MUDANÇA: o CEP manda e a posição precisa estar na CIDADE do CEP (mesmo caminho da busca do visitante).
  // Só se o CEP falhar, tenta o endereço escrito na planilha, também exigindo a cidade da planilha.
  async function descobrirCoordenadas(ponto) {
    // Só números do CEP.
    var cep = soDigitos(ponto.cep);
    // Passo 1: pelo CEP, se ele tiver 8 números.
    if (cep.length === 8) {
      try {
        // Posição do CEP, já conferida na cidade certa.
        var porCep = await localizarPorCep(cep);
        // Dentro do estado de São Paulo: está resolvido (e anota no console como foi achado, para facilitar conferência).
        if (posicaoValida(porCep.lat, porCep.lng)) {
          if (window.console) console.info('EcoPatas: "' + ponto.nome + '" posicionado pelo CEP (' + porCep.origem + ').');
          return { lat: porCep.lat, lng: porCep.lng };
        }
      } catch (e) { /* CEP não resolvido: tenta o endereço escrito abaixo */ }
    // Fecha o if do CEP.
    }
    // Passo 2 (reserva): pelo endereço escrito, exigindo a cidade que está na planilha.
    try {
      // Monta "rua, bairro, cidade, UF, Brasil" ignorando partes vazias.
      var geo = await geocodificarNaCidade({ q: [ponto.endereco, ponto.bairro, ponto.cidade, ponto.uf || 'SP', 'Brasil'].filter(Boolean).join(', ') }, ponto.cidade);
      // Aceita se estiver dentro do estado.
      if (posicaoValida(geo.lat, geo.lng)) {
        if (window.console) console.info('EcoPatas: "' + ponto.nome + '" posicionado pelo endereço escrito.');
        return { lat: geo.lat, lng: geo.lng };
      }
    } catch (e) { /* endereço não encontrado: devolve null abaixo */ }
    // Não deu certo: devolve null (o ponto ficará de fora até alguém corrigir o CEP/endereço).
    return null;
  // Fecha descobrirCoordenadas.
  }

  // Procura, pelo CEP, a posição dos pontos que ainda não foram posicionados por ele. Devolve true se descobriu alguma.
  // MUDANÇA: agora inclui os pontos antigos (que tinham reserva em coordenadas.js), não só os novos.
  // "aoAvancar" (opcional) é chamada a cada ATUALIZAR_TELA_A_CADA pontos feitos, para a tela ir melhorando aos poucos.
  async function completarCoordenadas(lista, aoAvancar) {
    // Posições já descobertas antes.
    var cache = lerStorage(CHAVE_CACHE_COORDS, {});
    // Marcador de "algo mudou" e contador de pontos feitos nesta rodada.
    var mudou = false;
    var feitos = 0;
    // Percorre os pontos um a um (em fila, para não sobrecarregar os serviços de CEP e de mapa).
    for (var i = 0; i < lista.length; i++) {
      // Ponto da vez.tro
      var p = lista[i];
      // Já tem posição digitada na planilha? Nada a fazer.
      if (isFinite(p.lat) && isFinite(p.lng)) continue;
      // Chave = CEP + endereço.
      var chave = PLANILHA.chaveDoPonto(p);
      // O que o navegador já sabe deste endereço.
      var guardado = cache[chave];
      // Já posicionado pelo CEP? Pula.
      if (guardado && guardado.lat != null) continue;
      // Tem posição em coordenadas.js que já é confiável (gerada pelo CEP) ou o modo antigo está ligado? Pula.
      if (SEMENTE[chave] && (COORDENADAS_SAO_DO_CEP || !CFG.posicionarPelaCep)) continue;
      // Falhou há menos de 24 horas? Não insiste agora.
      if (guardado && Date.now() - guardado.t < TENTAR_DE_NOVO_MS) continue;
      // Descobre a posição pelo CEP.
      var achou = await descobrirCoordenadas(p);
      // Guarda o resultado (ou a falha, com a hora) para não repetir a consulta.
      cache[chave] = achou ? { lat: achou.lat, lng: achou.lng, t: Date.now() } : { t: Date.now() };
      // Não achou: avisa no console qual ponto precisa de atenção (ele continua com a reserva, se tiver).
      if (!achou) {
        if (window.console) console.warn('EcoPatas: não achei a posição de "' + p.nome + '" pelo CEP. Confira o CEP e o endereço na planilha (ou preencha Latitude/Longitude).');
        continue;
      }
      // Achou: marca a novidade e conta mais um ponto feito.
      mudou = true;
      feitos++;
      // Se o ponto tinha posição antiga e ela mudou bastante (mais de 2 km), avisa no console para conferência.
      var antiga = SEMENTE[chave];
      if (antiga && window.console) {
        var km = distanciaKm(antiga.lat, antiga.lng, achou.lat, achou.lng);
        if (km > 2) console.info('EcoPatas: "' + p.nome + '" mudou ' + km.toFixed(1) + ' km em relação à posição antiga. Confira se o CEP está certo.');
      }
      // A cada lote, guarda no navegador e atualiza a tela com o que já foi achado.
      if (feitos % ATUALIZAR_TELA_A_CADA === 0) {
        gravarStorage(CHAVE_CACHE_COORDS, cache);
        if (window.console) console.info('EcoPatas: ' + feitos + ' pontos posicionados pelo CEP até agora...');
        if (aoAvancar) aoAvancar();
      }
    // Fecha o for.
    }
    // Guarda tudo no navegador.
    gravarStorage(CHAVE_CACHE_COORDS, cache);
    // Informa se houve novidade.
    return mudou;
  // Fecha completarCoordenadas.
  }

  // Troca a lista de pontos do site e refaz o que depende dela (filtros, números e resultado da busca atual).
  function trocarPontos(lista) {
    // Recalcula a lista válida, já com as posições conhecidas.
    PONTOS = prepararPontos(aplicarCoordenadasLocais(lista));
    ROTAS = {}; GEOMETRIAS = {}; // NOVO: pontos mudaram, as rotas guardadas deixam de valer
    // Redesenha os botões de filtro (as contagens mudam).
    renderFiltros();
    // Atualiza os números da seção "Impacto".
    atualizarEstatisticas();
    // Se a pessoa já fez uma busca, refaz o resultado com os pontos novos.
    if (estado.usuario) aplicarBusca(estado.usuario);
  // Fecha trocarPontos.
  }

  // NOVO: posiciona pelo CEP, em segundo plano, os pontos de uma lista (da planilha ou de js/pontos.js) e vai atualizando a tela.
  async function posicionarPeloCep(lista) {
    // Sem leitor ou já em andamento: não faz nada (a próxima rodada retoma de onde parou, pois o navegador guarda o que já foi feito).
    if (!PLANILHA || posicionando) return;
    // Liga a trava.
    posicionando = true;
    try {
      // Como atualizar a tela: sempre com a lista mais recente (a planilha pode ter mudado durante o trabalho).
      var avancar = function () { if (listaAtual) trocarPontos(listaAtual); };
      // Posiciona e, se algo mudou, atualiza a tela uma última vez.
      if (await completarCoordenadas(lista, avancar)) avancar();
    } catch (erro) {
      // Falha inesperada: avisa no console e segue (os pontos continuam com a reserva).
      if (window.console) console.warn('EcoPatas: o posicionamento pelo CEP parou.', erro);
    } finally {
      // Desliga a trava, aconteça o que acontecer.
      posicionando = false;
    // Fecha o try/catch/finally.
    }
  // Fecha posicionarPeloCep.
  }

  // Uma rodada completa: baixa a planilha, mostra os pontos e completa as posições que faltam.
  async function atualizarPelaPlanilha() {
    // Sem leitor, sem link, ou já ocupado: não faz nada.
    if (!PLANILHA || !CFG.planilhaUrl || planilhaOcupada) return;
    // Liga a trava e anota a hora.
    planilhaOcupada = true;
    ultimaConsultaPlanilha = Date.now();
    try {
      // Baixa o CSV e converte em pontos.
      var texto = await PLANILHA.baixar(CFG.planilhaUrl);
      var lista = PLANILHA.converter(texto, MATERIAIS);
      // Resposta que não parece a planilha de pontos (ex.: página de erro): mantém os pontos atuais.
      if (!lista.length) throw new Error('A planilha veio vazia ou fora do formato esperado');
      // NOVO: esta passa a ser a lista mais recente.
      listaAtual = lista;
      // Só refaz a tela se o conteúdo mudou desde a última vez.
      if (texto !== ultimoTextoPlanilha) {
        // Lembra o texto novo e guarda no navegador (a próxima abertura do site já nasce atualizada).
        ultimoTextoPlanilha = texto;
        gravarStorage(CHAVE_CACHE_PLANILHA, { texto: texto, t: Date.now() });
        // Mostra já os pontos que têm posição conhecida.
        trocarPontos(lista);
      // Fecha o if do texto mudado.
      }
      // MUDANÇA: em segundo plano (sem esperar), posiciona pelo CEP todos os pontos ainda sem posição pelo CEP e atualiza a tela aos poucos.
      posicionarPeloCep(lista);
    } catch (erro) {
      // Falhou (sem internet, planilha fora do ar...): o site segue com os pontos que já tem.
      if (window.console) console.warn('EcoPatas: não consegui atualizar pela planilha agora; mantendo os pontos atuais.', erro);
    } finally {
      // Desliga a trava, aconteça o que acontecer.
      planilhaOcupada = false;
    // Fecha o try/catch/finally.
    }
  // Fecha atualizarPelaPlanilha.
  }

  // Liga a atualização automática: ao abrir o site, a cada X minutos e quando a pessoa volta para a aba.
  function agendarAtualizacaoPlanilha() {
    // Sem o leitor, não há o que fazer.
    if (!PLANILHA) return;
    // NOVO: sem link da planilha, o site usa js/pontos.js; posiciona esses pontos pelo CEP em segundo plano (depois do carregamento).
    if (!CFG.planilhaUrl) {
      // Só se houver pontos em js/pontos.js.
      if (Array.isArray(window.ECOPATAS_PONTOS)) setTimeout(function () { listaAtual = window.ECOPATAS_PONTOS; posicionarPeloCep(listaAtual); }, 1500);
      // Nada mais a agendar sem planilha.
      return;
    }
    // Primeira consulta já na abertura (sem travar o resto da página).
    atualizarPelaPlanilha();
    // Intervalo em minutos (mínimo 1) convertido para milissegundos.
    var ms = Math.max(1, Number(CFG.planilhaAtualizaMin) || 2) * 60000;
    // Repete só com a aba visível (não gasta internet com a aba escondida).
    setInterval(function () { if (!document.hidden) atualizarPelaPlanilha(); }, ms);
    // Ao voltar para a aba, confere de novo, se a última consulta tiver mais de 30 segundos.
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && Date.now() - ultimaConsultaPlanilha > 30000) atualizarPelaPlanilha();
    // Fecha o ouvinte.
    });
  // Fecha agendarAtualizacaoPlanilha.
  }

  /* ========================================================================
     EVENTOS E INICIALIZACAO
     ====================================================================== */

  function elementoDoClique(evento, seletor) {
    var alvo = evento.target;
    if (!alvo || typeof alvo.closest !== 'function') return null;
    return alvo.closest(seletor);
  }

  function ligarEventos() {
    if (el.form) {
      el.form.addEventListener('submit', async function (evento) {
        evento.preventDefault();
        await buscarPorCep(soDigitos(el.input.value));
      });
    }

    if (el.input) {
      el.input.addEventListener('input', function () {
        el.input.value = formatarCep(el.input.value);
        if (el.campo) el.campo.classList.remove('is-erro');
        feedback('');
      });
    }

    if (el.btnGeo) el.btnGeo.addEventListener('click', usarLocalizacaoAtual);

    if (el.filtros) {
      // Escuta o painel inteiro (botões + botão "Limpar filtro"): o clique "sobe" até aqui (delegação de eventos).
      el.filtros.parentNode.addEventListener('click', async function (evento) {
        // Descobre se o clique foi em um botão com data-material (ou dentro dele).
        var botao = elementoDoClique(evento, 'button[data-material]');
        // Se foi em outro lugar, ignora.
        if (!botao) return;
        // Lê qual material o botão representa.
        var id = botao.getAttribute('data-material');
        // "Todos" / "Limpar filtro" desligam tudo.
        if (id === 'todos') {
          // Esvazia a lista de materiais marcados.
          estado.materiaisAtivos = [];
        // Qualquer outro botão alterna: marca se estava desmarcado, desmarca se estava marcado.
        } else {
          // Procura a posição do material na lista de marcados (-1 = ainda não está).
          var pos = estado.materiaisAtivos.indexOf(id);
          // Se não estava, adiciona; se estava, remove (splice apaga 1 item naquela posição).
          if (pos === -1) estado.materiaisAtivos.push(id); else estado.materiaisAtivos.splice(pos, 1);
        // Fecha o if/else.
        }
        // Redesenha os botões para refletir o que está marcado.
        renderFiltros();
        // Se já existe uma busca feita, refaz o resultado com o novo filtro.
        if (estado.usuario) await aplicarBusca(estado.usuario);
      // Fecha o ouvinte de clique.
      });
    // Fecha o if (el.filtros).
    }

    document.addEventListener('click', function (evento) {
      var alvo = elementoDoClique(evento, '[data-centralizar]');
      if (!alvo) return;
      evento.preventDefault();
      centralizarEm(alvo.getAttribute('data-centralizar'));
    });

    if (el.navToggle && el.nav) {
      el.navToggle.addEventListener('click', function () {
        var aberto = el.nav.classList.toggle('is-open');
        el.navToggle.setAttribute('aria-expanded', aberto ? 'true' : 'false');
      });
    }
  }

  async function iniciar() {
    if (el.ano) el.ano.textContent = new Date().getFullYear();

    // REMOVIDO: o bloco que montava o link mailto do "Quero cadastrar um ponto".

    renderFiltros();
    atualizarEstatisticas();
    ligarEventos();
    // NOVO: desenha o mapa redondo do topo (sem await: ele carrega sozinho e não trava o resto).
    iniciarMapaHero();
    // NOVO: depois que a página terminou de carregar, refina a posição de cada ponto pelo CEP dele (sem travar a abertura do site).
    agendarRefinoPorCep();
    // NOVO: liga a leitura da planilha em tempo real (só funciona se planilhaUrl estiver preenchida).
    agendarAtualizacaoPlanilha();

    if (!PONTOS.length) {
      feedback('Nenhum ponto cadastrado em js/pontos.js. Adicione registros para a busca funcionar.', 'info');
    }

    var cepInicial = cepDaUrl();
    if (cepInicial && el.input) {
      el.input.value = formatarCep(cepInicial);
      await buscarPorCep(cepInicial);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', async function () {
      await iniciar();
    });
  } else {
    iniciar();
  }





})();