/* ==========================================================================
   EcoPatas - LEITOR DA PLANILHA ONLINE (Google Planilhas)

   O QUE ESTE ARQUIVO FAZ
   ----------------------
   1) baixar(url)        -> baixa a planilha publicada (formato CSV) pela internet.
   2) converter(csv, m)  -> transforma o CSV em uma lista de pontos, no mesmo formato
                            que o site ja usa (o mesmo de js/pontos.js).
   3) chaveDoPonto(p)    -> cria uma "impressao digital" CEP + endereco do ponto
                            (serve para lembrar a latitude/longitude de cada endereco).

   ELE NAO MEXE NA TELA. Quem usa estas funcoes e o js/app.js.

   COMO EDITAR (so se for preciso)
   -------------------------------
   - Quer aceitar outro nome de coluna na planilha? Acrescente o nome na lista CAMPOS abaixo.
   - Os itens aceitos (tampinhas, lacres...) NAO ficam aqui: vem de ECOPATAS_MATERIAIS.
   ========================================================================== */

// Executa tudo dentro de uma funcao que se chama sozinha: nada aqui "vaza" para o resto do site.
(function () {
  // Modo estrito: avisa erros bobos (como variavel sem declarar).
  'use strict';

  // ------------------------------------------------------------------------
  // NOMES DE COLUNA ACEITOS
  // ------------------------------------------------------------------------

  // Para cada informacao do ponto, a lista de titulos de coluna que a planilha pode ter.
  // Acentos, maiusculas e o que vier depois do nome (ex.: "(opcional)") sao ignorados.
  var CAMPOS = {
    // Nome do estabelecimento que aparece no cartao e no mapa.
    nome: ['estabelecimento', 'nome', 'nome do ponto'],
    // Regiao (Zona Leste, ABC...). Hoje so serve para organizar a planilha.
    regiao: ['regiao'],
    // Bairro do ponto.
    bairro: ['bairro'],
    // Cidade do ponto.
    cidade: ['cidade'],
    // Estado (sigla). Se a coluna nao existir ou estiver vazia, vale SP.
    uf: ['uf', 'estado'],
    // Rua e numero.
    endereco: ['endereco'],
    // CEP do ponto (o site usa para descobrir a posicao no mapa sozinho).
    cep: ['cep'],
    // Dias e horarios de entrega.
    horario: ['horario', 'horario para entrega'],
    // Avisos extras (ex.: "Limite de 1 saco por pessoa").
    obs: ['observacoes', 'observacao', 'obs'],
    // Telefone de contato (opcional).
    telefone: ['telefone', 'contato', 'whatsapp'],
    // Tipo do local (opcional): ONG, Pet shop...
    tipo: ['tipo'],
    // "Sim"/"Nao": permite esconder um ponto do site sem apagar a linha.
    ativo: ['aparece no site', 'ativo', 'mostrar no site'],
    // Latitude digitada na mao (opcional, so para corrigir um ponto fora do lugar).
    lat: ['latitude', 'lat'],
    // Longitude digitada na mao (opcional).
    lng: ['longitude', 'lng', 'lon']
  // Fecha a lista de campos.
  };

  // Respostas que significam "NAO" nas colunas Sim/Nao (ja sem acento e em minusculo).
  var RESPOSTAS_NAO = ['nao', 'n', 'no', '0', 'false', '-', '--', 'oculto', 'inativo'];

  // ------------------------------------------------------------------------
  // FUNCOES DE APOIO
  // ------------------------------------------------------------------------

  // Tira acentos e deixa em minusculo: "Região" vira "regiao".
  function semAcento(texto) {
    // normalize('NFD') separa a letra do acento; o replace apaga so os acentos.
    return String(texto == null ? '' : texto).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Fecha semAcento.
  }

  // Deixa o texto "comparavel": sem acento, sem pontuacao, so letras/numeros separados por espaco.
  function normalizar(texto) {
    // Troca tudo que nao e letra/numero por espaco e apara as pontas.
    return semAcento(texto).replace(/[^a-z0-9]+/g, ' ').trim();
  // Fecha normalizar.
  }

  // Mantem so os numeros: soDigitos('01001-000') devolve '01001000'.
  function soDigitos(valor) {
    // Apaga tudo que nao for 0-9.
    return String(valor == null ? '' : valor).replace(/\D/g, '');
  // Fecha soDigitos.
  }

  // Arruma o CEP: devolve '01001-000'. O Excel/Sheets costuma "comer" o zero da frente (1001000).
  function formatarCepPonto(valor) {
    // Pega so os numeros digitados.
    var d = soDigitos(valor);
    // Se faltaram zeros na frente (5 a 7 numeros), completa ate 8.
    if (d.length >= 5 && d.length < 8) d = ('00000000' + d).slice(-8);
    // CEP completo: coloca o tracinho. Qualquer outra coisa volta sem mudar (o site avisa no console).
    return d.length === 8 ? d.slice(0, 5) + '-' + d.slice(5) : d;
  // Fecha formatarCepPonto.
  }

  // Converte "-23,55" ou "-23.55" em numero. Fora do Brasil (ou vazio) vira NaN = "nao informado".
  function lerNumero(valor, minimo, maximo) {
    // Troca virgula por ponto e converte.
    var n = parseFloat(String(valor == null ? '' : valor).replace(',', '.'));
    // So vale se for um numero dentro da faixa do Brasil.
    return isFinite(n) && n >= minimo && n <= maximo ? n : NaN;
  // Fecha lerNumero.
  }

  // "Impressao digital" do ponto = CEP + endereco. Se alguem mudar o endereco, a chave muda
  // e o site descobre a posicao nova sozinho.
  function chaveDoPonto(ponto) {
    // Junta os numeros do CEP com o endereco simplificado.
    return soDigitos(ponto.cep) + '|' + normalizar(ponto.endereco);
  // Fecha chaveDoPonto.
  }

  // Cria um id curto e unico a partir do nome e da cidade (usado so internamente pelo site).
  function criarId(ponto, jaUsados) {
    // Base: "nome cidade" com tracos no lugar dos espacos.
    var base = normalizar(ponto.nome + ' ' + ponto.cidade).replace(/ /g, '-') || 'ponto';
    // Se ja existe outro igual, acrescenta -2, -3...
    var id = base, n = 2;
    // Repete ate achar um id livre.
    while (jaUsados[id]) id = base + '-' + (n++);
    // Marca como usado.
    jaUsados[id] = true;
    // Devolve o id final.
    return id;
  // Fecha criarId.
  }

  // ------------------------------------------------------------------------
  // LEITOR DE CSV (aceita aspas, virgulas e quebras de linha dentro das celulas)
  // ------------------------------------------------------------------------

  // Recebe o texto do CSV e devolve uma lista de linhas; cada linha e uma lista de celulas.
  function lerCsv(texto) {
    // linhas = resultado; linha = linha atual; campo = celula atual; entreAspas = estamos dentro de "..."?
    var linhas = [], linha = [], campo = '', entreAspas = false;
    // Anda letra por letra pelo texto.
    for (var i = 0; i < texto.length; i++) {
      // Letra atual.
      var c = texto.charAt(i);
      // Dentro de aspas, quase tudo vale como texto comum.
      if (entreAspas) {
        // Aspas duplas seguidas ("") significam uma aspa de verdade no texto.
        if (c === '"' && texto.charAt(i + 1) === '"') { campo += '"'; i++; }
        // Uma aspa sozinha fecha o trecho entre aspas.
        else if (c === '"') entreAspas = false;
        // Qualquer outra letra entra na celula.
        else campo += c;
      // Fora das aspas:
      } else if (c === '"') {
        // Aspa abre um trecho entre aspas.
        entreAspas = true;
      } else if (c === ',') {
        // Virgula termina a celula.
        linha.push(campo); campo = '';
      } else if (c === '\n' || c === '\r') {
        // Quebra de linha termina a celula e a linha (\r\n conta como uma quebra so).
        if (c === '\r' && texto.charAt(i + 1) === '\n') i++;
        linha.push(campo); campo = '';
        linhas.push(linha); linha = [];
      } else {
        // Letra comum: entra na celula.
        campo += c;
      // Fecha o if/else.
      }
    // Fecha o for.
    }
    // Se o arquivo nao terminou com quebra de linha, guarda a ultima linha.
    if (campo !== '' || linha.length) { linha.push(campo); linhas.push(linha); }
    // Devolve a tabela.
    return linhas;
  // Fecha lerCsv.
  }

  // Le uma celula da linha pelo nome do campo ('' se a coluna nao existir).
  function celula(linha, colunas, campo) {
    // Descobre em que posicao esta a coluna deste campo.
    var i = colunas[campo];
    // Sem coluna = vazio; com coluna = texto sem espacos sobrando.
    return i === undefined ? '' : String(linha[i] == null ? '' : linha[i]).trim();
  // Fecha celula.
  }

  // ------------------------------------------------------------------------
  // BAIXAR A PLANILHA
  // ------------------------------------------------------------------------

  // Baixa o CSV da planilha publicada. Devolve uma promessa com o texto.
  function baixar(url) {
    // Acrescenta um numero na URL para o navegador nao reaproveitar uma copia antiga.
    var separador = url.indexOf('?') === -1 ? '?' : '&';
    // Se o navegador permitir, desiste sozinho depois de 15 segundos (nao trava o site).
    var controle = window.AbortController ? new AbortController() : null;
    // Programa a desistencia.
    var relogio = controle ? setTimeout(function () { controle.abort(); }, 15000) : null;
    // Faz o pedido sem usar copia guardada.
    return fetch(url + separador + '_=' + Date.now(), { cache: 'no-store', signal: controle ? controle.signal : undefined })
      .then(function (resposta) {
        // Chegou resposta: cancela o relogio de desistencia.
        if (relogio) clearTimeout(relogio);
        // Erro do servidor (planilha nao publicada, link errado...).
        if (!resposta.ok) throw new Error('Planilha indisponivel (' + resposta.status + ')');
        // Devolve o texto do CSV.
        return resposta.text();
      }, function (erro) {
        // Falhou (sem internet, tempo esgotado): cancela o relogio e repassa o erro.
        if (relogio) clearTimeout(relogio);
        throw erro;
      // Fecha o then.
      });
  // Fecha baixar.
  }

  // ------------------------------------------------------------------------
  // CSV -> LISTA DE PONTOS
  // ------------------------------------------------------------------------

  // Recebe o texto do CSV e a lista de materiais do site; devolve a lista de pontos.
  // Se o texto nao for uma planilha de pontos (ex.: pagina de erro), devolve lista vazia.
  function converter(texto, materiais) {
    // Le a tabela inteira (tirando o caractere invisivel que alguns programas colocam no inicio).
    var tabela = lerCsv(String(texto || '').replace(/^\uFEFF/, ''));
    // Procura a linha de titulos: a primeira que tem "Estabelecimento" (ou "Nome").
    var linhaTitulos = -1;
    // Percorre as linhas ate achar.
    for (var t = 0; t < tabela.length && linhaTitulos < 0; t++) {
      // Esta linha tem uma celula chamada estabelecimento/nome?
      if (tabela[t].some(function (c) { var n = normalizar(c); return n === 'estabelecimento' || n === 'nome'; })) linhaTitulos = t;
    // Fecha o for.
    }
    // Nao achou titulos: nao e a planilha certa.
    if (linhaTitulos < 0) return [];

    // Titulos ja "limpos" para comparar.
    var titulos = tabela[linhaTitulos].map(normalizar);
    // colunas: campo -> posicao da coluna (ex.: { nome: 2, cep: 5 }).
    var colunas = {};
    // usadas: posicoes que ja pertencem a algum campo (para nao confundir com itens aceitos).
    var usadas = {};
    // Para cada campo conhecido...
    Object.keys(CAMPOS).forEach(function (campo) {
      // ...procura o primeiro titulo que bate com um dos nomes aceitos.
      titulos.forEach(function (titulo, i) {
        // Ja achou este campo antes? Entao nao procura de novo.
        if (colunas[campo] !== undefined) return;
        // Bate se for igual ao nome aceito ou comecar com ele (ex.: "latitude opcional").
        var bate = CAMPOS[campo].some(function (nomeAceito) { return titulo === nomeAceito || titulo.indexOf(nomeAceito + ' ') === 0; });
        // Guarda a posicao da coluna.
        if (bate && !usadas[i]) { colunas[campo] = i; usadas[i] = true; }
      // Fecha o forEach dos titulos.
      });
    // Fecha o forEach dos campos.
    });

    // colunasItens: para cada item aceito (tampinhas...), em que coluna ele esta.
    var colunasItens = [];
    // Para cada material cadastrado no site...
    (materiais || []).forEach(function (mat) {
      // ...aceita o titulo igual ao nome do item (ex.: "Lacres de alumínio") ou ao id (ex.: "lacres").
      var nomes = [normalizar(mat.rotulo), normalizar(mat.id)];
      // Procura a coluna correspondente.
      for (var i = 0; i < titulos.length; i++) {
        // Pula colunas que ja sao de outro campo.
        if (usadas[i] || !titulos[i]) continue;
        // Bate com algum dos nomes?
        if (nomes.some(function (n) { return titulos[i] === n || titulos[i].indexOf(n + ' ') === 0; })) {
          // Guarda e para de procurar este item.
          colunasItens.push({ id: mat.id, coluna: i });
          usadas[i] = true;
          break;
        // Fecha o if.
        }
      // Fecha o for.
      }
    // Fecha o forEach dos materiais.
    });

    // Resultado final e controle de ids repetidos.
    var lista = [], idsUsados = {};
    // Percorre as linhas abaixo dos titulos.
    for (var r = linhaTitulos + 1; r < tabela.length; r++) {
      // Linha atual.
      var linha = tabela[r];
      // Campos principais da linha.
      var nome = celula(linha, colunas, 'nome');
      var endereco = celula(linha, colunas, 'endereco');
      var cep = formatarCepPonto(celula(linha, colunas, 'cep'));
      // Linha sem nome, ou sem endereco e sem CEP, e tratada como linha em branco.
      if (!nome || (!endereco && !cep)) continue;
      // Coluna "Aparece no site?" com "Nao": pula este ponto.
      if (RESPOSTAS_NAO.indexOf(semAcento(celula(linha, colunas, 'ativo'))) !== -1) continue;

      // Itens aceitos: celula preenchida com qualquer coisa que nao seja "Nao" = aceita.
      var aceitos = colunasItens.filter(function (item) {
        // Texto da celula daquele item.
        var valor = semAcento(String(linha[item.coluna] == null ? '' : linha[item.coluna]).trim());
        // Vazia ou "nao" = nao aceita.
        return valor !== '' && RESPOSTAS_NAO.indexOf(valor) === -1;
      // Termina o filtro e pega so os ids.
      }).map(function (item) { return item.id; });
      // Se a planilha nao tem colunas de itens, ou a linha esta toda em branco, entende-se "aceita tudo".
      var linhaSemMarcas = colunasItens.every(function (item) { return String(linha[item.coluna] == null ? '' : linha[item.coluna]).trim() === ''; });
      // Aplica a regra acima.
      if (!colunasItens.length || linhaSemMarcas) aceitos = (materiais || []).map(function (m) { return m.id; });

      // Monta o ponto no mesmo formato de js/pontos.js.
      var ponto = {
        // Cidade e estado (SP quando nao informado).
        cidade: celula(linha, colunas, 'cidade'),
        uf: (celula(linha, colunas, 'uf') || 'SP').toUpperCase().slice(0, 2),
        // Dados de texto.
        nome: nome,
        regiao: celula(linha, colunas, 'regiao'),
        tipo: celula(linha, colunas, 'tipo'),
        endereco: endereco,
        bairro: celula(linha, colunas, 'bairro'),
        cep: cep,
        telefone: celula(linha, colunas, 'telefone'),
        horario: celula(linha, colunas, 'horario'),
        obs: celula(linha, colunas, 'obs'),
        // Itens aceitos.
        materiais: aceitos,
        // Posicao digitada na mao (NaN = nao informada; o site descobre sozinho).
        lat: lerNumero(celula(linha, colunas, 'lat'), -35, 6),
        lng: lerNumero(celula(linha, colunas, 'lng'), -75, -30)
      // Fecha o ponto.
      };
      // Cria o id unico e guarda o ponto.
      ponto.id = criarId(ponto, idsUsados);
      lista.push(ponto);
    // Fecha o for das linhas.
    }
    // Entrega a lista pronta.
    return lista;
  // Fecha converter.
  }

  // Deixa as funcoes disponiveis para o app.js.
  window.EcoPatasPlanilha = { baixar: baixar, converter: converter, chaveDoPonto: chaveDoPonto };
// Fecha a funcao que se chama sozinha.
})();
