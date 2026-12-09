# Red Gold - Controle de Estoque (PWA)

Sistema web para controlar o estoque da Red Gold Food Brasil, uma empresa que recebe
carne bovina em quartos, processa em cortes e vende o produto embalado.

O sistema funciona como um PWA (Progressive Web App): pode ser instalado no celular
ou no computador e continua abrindo mesmo sem internet.

## O que o sistema faz

**Lotes:** cada descarga de caminhão é um lote. O lote passa por três etapas:

1. **Recebendo:** o funcionário lança cada quarto (dianteiro ou traseiro) com o peso da
   balança. Essa tela funciona sem internet: os quartos ficam guardados no aparelho e são
   enviados quando a conexão volta.
2. **Em processamento:** depois de concluir o recebimento, o lote recebe os lançamentos
   de produção (produto, embalagens e peso) e o peso da perda (ossos e sebo).
3. **Finalizado:** com a perda informada o lote pode ser finalizado e não aceita mais
   alterações. Ele pode ser reaberto se precisar corrigir algo.

Para cada lote o sistema calcula o peso de chegada, o percentual de perda e o peso final.

**Nota fiscal do lote:** cada lote pode ter a NF de compra. Dá para escolher o PDF da nota
e clicar em "Ler com IA": o servidor manda o PDF para a API da Anthropic (Claude), que devolve
número, emitente, data, quantidade de peças, peso e valor. Os campos lidos ficam em amarelo
para conferir antes de salvar. Sem a chave da API os campos são preenchidos à mão.

Depois de salva, a nota é comparada com o que chegou:

- peças da nota x quartos lançados;
- peso da nota x peso da balança. Se a diferença passar de 0,5% é preciso escrever uma
  justificativa;
- valor: o sistema calcula o preço por kg da nota e quanto daria pelo peso da balança,
  mostrando a diferença em reais.

A IA só lê o PDF. As contas da comparação são feitas pelo sistema (`conferencia.js`).

**Etiquetas:** cada lançamento de produção tem um botão "Etiquetas", que abre uma página para
imprimir:

- etiqueta do pacote (85 x 128 mm): uma por embalagem, com o corte, peso do pacote, lote,
  fabricação, validade (12 meses) e conservação;
- etiqueta da caixa de 20 kg (100 x 150 mm): os pacotes são divididos em caixas de até 20 kg.
  Cada etiqueta mostra o peso líquido, quantos pacotes tem dentro, lote, datas e "caixa X de N".
  A última caixa pode ter menos pacotes.

A impressão é feita pelo próprio navegador.

**Produtos:** cadastro dos cortes que a empresa produz. Produto inativo não aparece para
lançar produção.

**Produção:** lista de tudo que foi produzido, com filtro por produto.

**Saídas:** registro das vendas. Não deixa vender mais do que tem em estoque.

**Saldo:** quanto tem de cada produto, em embalagens e em quilos
(produção menos saídas).

## Chave da API (leitura da nota)

Copie `.env.exemplo` para `.env` e coloque a chave da Anthropic em `ANTHROPIC_API_KEY`.
O `.env` não vai para o git. O `npm start` já carrega esse arquivo.

## Dados de demonstração

```
npm run demo
```

Apaga lotes, produção, saídas e notas e coloca dados fictícios dos últimos 2 meses
(os produtos continuam). O último lote fica em "Recebendo" e o penúltimo em processamento
sem nota fiscal, para mostrar o recebimento e a leitura da nota.

## Testes

```
npm test
```

Testa a comparação da nota com o recebido e a divisão dos pacotes em caixas.

## PWA

- `public/manifest.json` descreve o app (nome, ícones, cor) para o navegador oferecer a
  instalação.
- `public/sw.js` é o service worker. Ele guarda as páginas, o CSS e o JS em cache na
  instalação e responde com o cache quando a rede falha. As respostas da API também ficam
  em cache, então as telas abrem com os últimos dados vistos.
- O botão "Instalar app" aparece no topo quando o navegador permite a instalação.
- A faixa amarela avisa quando o aparelho está sem conexão.

## Tecnologias

- Node.js com Express na API
- SQLite (módulo `node:sqlite`, que já vem no Node)
- HTML, CSS e JavaScript puro no front

## Estrutura

```
test/              testes (node --test)
server.js          inicia o servidor e registra as rotas
banco.js           abre o banco e cria as tabelas
conferencia.js     compara a nota fiscal com o que foi recebido
leitor-nf.js       manda o PDF da nota para a IA e devolve os campos lidos
rotas/             uma rota da API por assunto
public/            arquivos do front
  css/estilo.css
  js/comum.js      funções usadas em todas as páginas
  js/caixas.js     divide os pacotes em caixas de 20 kg
  js/*.js          um arquivo por página
  manifest.json
  sw.js
  icones/
```
