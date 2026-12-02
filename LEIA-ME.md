# EcoPatas

Site que recebe um **CEP**, estima a região do usuário e mostra, em um mapa, o
**ponto de coleta mais próximo** da rede cadastrada.

Cores da marca: laranja `#E35F1E`, teal `#347271` e branco `#FFFFFF`.
Imagens da marca em `OsAssets/` (logo `logo.png`, ilustração `animais.png`).

---

## Como rodar

Não precisa de build nem de instalação.

1. Abra o arquivo `index.html` no navegador (duplo clique), **ou**
2. No VS Code, use a extensão *Live Server* (botão direito em `index.html` → *Open with Live Server*).

> Recomendado usar Live Server. Alguns navegadores restringem requisições feitas
> direto do disco (`file://`), e aí a consulta de CEP pode falhar.

---

## Estrutura dos arquivos

```
EcoPatas/
├─ index.html          → página única (hero + resultados + como funciona + rodapé)
├─ css/style.css       → estilos e responsividade
├─ js/pontos.js        → BASE DE DADOS dos pontos de coleta + configurações
├─ js/coordenadas.js   → latitude/longitude de cada ponto (uma linha por ponto)
├─ js/planilha.js      → NOVO: lê a planilha online (Google Planilhas) e transforma em pontos
├─ js/regioes.js       → regiões do mapa redondo do topo da página
├─ js/app.js           → lógica: CEP → coordenadas → distância → mapa
└─ OsAssets/           → logo e ilustração da marca
```

---

## NOVO: pontos em tempo real pela planilha (recomendado)

Quem cuida dos pontos **só edita a planilha** (`planilha_pontos_coleta_ecopatas.xlsx`, aba
*Como editar* explica tudo em linguagem simples). O site lê a planilha pela internet e se atualiza
sozinho, **sem mexer em código e sem precisar de latitude/longitude**: ao achar um endereço novo,
o site descobre a posição pelo CEP/endereço e guarda o resultado no navegador.

> Um arquivo `.xlsx` guardado no computador não consegue atualizar um site online.
> Por isso a planilha precisa estar no **Google Planilhas** (grátis). O `.xlsx` serve só como ponto de partida.

### Configuração (uma única vez, por quem administra o site)

1. Entre no [Google Drive](https://drive.google.com), envie o arquivo `planilha_pontos_coleta_ecopatas.xlsx`,
   dê dois cliques e escolha **Abrir com → Google Planilhas**. Depois, **Arquivo → Salvar como Planilhas Google**.
2. Clique em **Compartilhar** e dê acesso de **Editor** para quem vai atualizar os pontos.
3. Vá em **Arquivo → Compartilhar → Publicar na Web**. Em *Link*, escolha a aba **Pontos de coleta**
   (não "Documento inteiro") e o formato **Valores separados por vírgula (.csv)**. Clique em **Publicar** e copie o link.
4. Abra `js/pontos.js`, ache `planilhaUrl: ''` e cole o link entre as aspas:

   ```js
   planilhaUrl: 'https://docs.google.com/spreadsheets/d/e/XXXXXXXX/pub?gid=0&single=true&output=csv',
   ```
5. Pronto. Dali em diante, tudo que for alterado na planilha chega ao site sozinho.

### Como funciona (para quem for dar manutenção)

- Ao abrir o site, `js/app.js` baixa o CSV (`js/planilha.js`), mostra os pontos e repete a conferência a cada
  `planilhaAtualizaMin` minutos (padrão 2) com a aba aberta. O Google leva alguns minutos para publicar uma edição.
- A última planilha baixada fica guardada no navegador: nas visitas seguintes o site abre na hora e funciona mesmo sem internet.
- Posição de cada ponto, nesta ordem: **(1)** Latitude/Longitude digitadas na planilha (opcional) → **(2)** posição achada
  pelo **CEP** e guardada no navegador → **(3)** reserva de `js/coordenadas.js` (só aparece até o CEP ser resolvido).
  **Todos os pontos, antigos e novos, seguem essa mesma regra** (`posicionarPelaCep: true` em `js/pontos.js`).
  O CEP dá a rua/bairro/cidade e o site procura a rua no OpenStreetMap **somente dentro dessa cidade** (assim uma rua de
  mesmo nome em outra cidade, como Guarulhos, é ignorada). Se não achar, tenta o endereço escrito na planilha, também
  exigindo a cidade da planilha. Posição que cair em outra cidade é descartada.
- Mudou o endereço/CEP de um ponto? A "chave" CEP + endereço muda, então o site busca a posição nova sozinho.
- **Deixar o site mais leve (faça uma única vez):** na primeira visita, cada navegador posiciona os pontos antigos pelo CEP
  em segundo plano (cerca de 2 minutos para ~90 pontos, uma consulta por segundo para respeitar o OpenStreetMap), e depois
  guarda tudo. Para ninguém precisar refazer isso, gere um `js/coordenadas.js` novo a partir dos CEPs:
  1. Abra o site, aperte **F12**, vá na aba **Console** e espere as mensagens *"pontos posicionados pelo CEP"* pararem (uns 2 a 3 minutos).
  2. Digite `ecopatasExportarCoordenadas()` e dê Enter. Se aparecer *"Pronto: N pontos pelo CEP"*, o texto já foi copiado
     (se não, copie do próprio console). Se aparecer *"Ainda faltam..."*, espere mais um pouco e rode de novo.
  3. Abra `js/coordenadas.js`, apague tudo, cole o texto e salve. Ele traz a marca `ECOPATAS_COORDENADAS_ORIGEM = 'cep'`:
     o site passa a confiar nessas posições e **não consulta mais os CEPs dos pontos antigos**.
  Pontos novos da planilha continuam sendo posicionados sozinhos pelo CEP.
- No console (F12) aparece *"X mudou N km em relação à posição antiga"* quando o CEP move um ponto mais de 2 km: vale conferir o CEP dele.
- Se a planilha sair do ar, vier vazia ou com link errado, o site **mantém os pontos que já tinha**.
- Sem `planilhaUrl` preenchido, o site continua usando os pontos de `js/pontos.js` e `js/coordenadas.js` (como antes).
  **Mantenha esses dois arquivos**: eles são o plano B e a fonte das posições conferidas dos pontos antigos.
- Ponto que não aparece? Abra o console do navegador (F12): o aviso *"não achei a posição de ..."* indica qual linha
  tem CEP/endereço que o mapa não reconheceu. Corrija na planilha (ou preencha Latitude/Longitude).
- Os títulos da linha 1 da planilha são lidos pelo nome (acentos e maiúsculas não importam), então as colunas podem
  mudar de ordem. Para aceitar outro nome de coluna, edite `CAMPOS` em `js/planilha.js`.
  Colunas de itens aceitos usam o mesmo nome do item em `ECOPATAS_MATERIAIS` (ex.: *Lacres de alumínio*).

---

## Como cadastrar os pontos reais (modo antigo, sem planilha)

Abra `js/pontos.js` e edite a lista `window.ECOPATAS_PONTOS`.
Cada ponto precisa destes campos:

| Campo | Exemplo | Observação |
|---|---|---|
| `id` | `'sp-centro-01'` | único na lista |
| `nome` | `'Abrigo Amigo Fiel'` | aparece no card e no mapa |
| `tipo` | `'ONG'`, `'Pet shop'`, `'Clinica veterinaria'`, `'Ecoponto'`, `'Condominio'` | texto livre |
| `endereco` | `'Rua das Flores, 120'` | rua e número |
| `bairro` | `'Centro'` | |
| `cidade` | `'São Paulo'` | |
| `uf` | `'SP'` | |
| `cep` | `'01001-000'` | com ou sem traço; o site busca a lat/lng exata por ele (BrasilAPI) e guarda no navegador. Sem coordenada no CEP, valem `lat`/`lng` |
| `telefone` | `'(11) 90000-0000'` | opcional |
| `horario` | `'Seg a sex, 9h às 18h'` | |
| `materiais` | `['medicamentos', 'racao']` | use os ids de `ECOPATAS_MATERIAIS` |
| `lat` / `lng` | — | **ficam em `js/coordenadas.js`**, não mais aqui (veja abaixo) |
| `obs` | `'Retirar senha na recepção'` | opcional |

### Onde mudar latitude e longitude

Abra `js/coordenadas.js`. Cada ponto tem **uma linha**, ligada pelo `id`:

```js
'sp-pinheiros-loja-novidario': { lat: -23.5670, lng: -46.6920 }, // Loja Novidário
```

Troque só os dois números. Ponto novo: cadastre em `pontos.js` e acrescente uma linha aqui
(sem linha, o ponto não aparece e o console do navegador avisa qual faltou).

### Os dois mapas

- **Mapa redondo do topo** → mostra as *regiões atendidas* de `js/regioes.js`.
- **Mapa dos resultados** → mostra os *pontos de coleta* de `js/pontos.js` + `js/coordenadas.js`.

Os dois usam o Google Maps e a mesma chave, mas listas diferentes. Para mudar uma região,
edite a linha dela em `js/regioes.js` (`lat`, `lng`, `nome`, `descricao`).

### Como descobrir latitude e longitude

1. Abra <https://www.openstreetmap.org> e encontre o endereço.
2. Clique com o botão direito no ponto exato → copie as coordenadas, **ou**
   use <https://nominatim.openstreetmap.org/search>.
3. Cole em `lat` e `lng` (no Brasil os dois valores são negativos).

### Materiais aceitos

Os filtros da tela são gerados a partir de `window.ECOPATAS_MATERIAIS`.
Para incluir um material novo: acrescente um item nessa lista
(`{ id, rotulo, icone }`) e use o mesmo `id` dentro de `materiais` dos pontos.

---

## Configurações disponíveis (`js/pontos.js`)

| Chave | Para que serve |
|---|---|
| `raioKm` | raio máximo considerado (km) |
| `limitePontos` | quantos pontos exibir na lista e no mapa |
| `raioIncertezaCepMetros` | raio do círculo de incerteza desenhado sobre o CEP |
| `modoDemonstracao` | liga/desliga os avisos de dados de demonstração |
| `planilhaUrl` | NOVO: link CSV da planilha publicada (vazio = usa os pontos deste arquivo) |
| `planilhaAtualizaMin` | NOVO: de quantos em quantos minutos conferir se a planilha mudou |
| `posicionarPelaCep` | NOVO: `true` = todos os pontos (antigos e novos) são posicionados pelo CEP; `false` = `coordenadas.js` manda |

---

## Como a busca funciona

1. **CEP → endereço + coordenadas**: consulta a
   [BrasilAPI](https://brasilapi.com.br/docs#tag/CEP-V2) (`/api/cep/v2/{cep}`),
   que costuma devolver o endereço e as coordenadas do CEP.
   Se ela falhar, o site usa o [ViaCEP](https://viacep.com.br/) para o endereço e o
   [Nominatim (OpenStreetMap)](https://nominatim.openstreetmap.org/) para as coordenadas.
   Se o ViaCEP também falhar, tenta o [OpenCEP](https://opencep.com/). Os endereços dessas APIs ficam em
   `js/pontos.js` (`apiBrasilApi`, `apiViaCep`, `apiNominatim`, `apiOpenCEP`); se algum sumir, o `app.js` tem um valor padrão.
2. **Distância**: fórmula de Haversine (distância em linha reta, não distância de rua).
3. **Ordenação**: do mais próximo para o mais distante; o primeiro é destacado em laranja.
4. **Mapa**: [Leaflet](https://leafletjs.com/) com tiles claros do CARTO sobre dados do
   OpenStreetMap. A posição do usuário aparece como um círculo de incerteza (o CEP aponta
   uma faixa de ruas, não uma casa) e há uma linha pontilhada até o ponto mais próximo.
5. **Localização do navegador**: o botão “Usar minha localização atual” usa
   `navigator.geolocation` e converte as coordenadas em endereço pelo Nominatim reverso.

Nada é gravado em servidor: todo o cálculo acontece no navegador.

---

## Avisos importantes


- A base em `js/pontos.js` contém **dados fictícios de demonstração** (nomes,
  endereços, telefones e CEPs inventados). Troque por dados reais antes de publicar.
- A distância exibida é **em linha reta**; a rota real pode ser maior.
- O Nominatim pede um e-mail de contato nas requisições. Troque
  `contatoTecnico` em `js/pontos.js` por um e-mail válido do projeto antes de ir
  para produção e evite muitas buscas seguidas (limite de uso do serviço público).
- As imagens da marca ficam em `OsAssets/`; mantenha os nomes dos arquivos ou
  atualize os caminhos em `index.html`.

---

## Próximos passos sugeridos

- [ ] Substituir os dados de demonstração por pontos reais verificados.
- [ ] Definir o e-mail técnico do projeto (`contatoTecnico`).
- [ ] Publicar em um serviço estático (GitHub Pages, Netlify, Vercel) para ganhar HTTPS
      — a geolocalização do navegador exige HTTPS.
- [ ] Revisar textos legais (política de privacidade e aviso de cookies, se houver).