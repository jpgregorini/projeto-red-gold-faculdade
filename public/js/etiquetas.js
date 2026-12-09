const producaoId = Number(new URLSearchParams(location.search).get('producao'))

const TAMANHOS = {
  pacote: '85mm 128mm',
  caixa: '100mm 150mm'
}

let producao = null

function dataCurta(data) {
  return data.toLocaleDateString('pt-BR')
}

function codigoLote(fabricacao, loteId) {
  const ano = fabricacao.getFullYear()
  const mes = String(fabricacao.getMonth() + 1).padStart(2, '0')
  const dia = String(fabricacao.getDate()).padStart(2, '0')
  return 'L' + ano + mes + dia + '-' + String(loteId).padStart(2, '0')
}

function pesoEtiqueta(valor) {
  return valor.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' kg'
}

function dadosComuns() {
  const fabricacao = new Date(producao.data)
  return {
    produto: escapar(producao.produto.toUpperCase()),
    fabricacao: dataCurta(fabricacao),
    validade: dataCurta(calcularValidade(fabricacao)),
    lote: codigoLote(fabricacao, producao.lote_id)
  }
}

function rodape() {
  return '<div class="conservacao">CONSERVAR CONGELADO A -18 °C OU MAIS FRIO.<br>' +
    'DEPOIS DE DESCONGELADO NÃO CONGELAR NOVAMENTE.</div>' +
    '<div class="empresa">Red Gold Food Brasil · Indústria Brasileira</div>'
}

function etiquetaPacote(dados, pesoPacote) {
  return '<div class="etiqueta pacote">' +
    '<div class="marca">RED GOLD</div>' +
    '<div class="tipo-carne">CARNE BOVINA CONGELADA</div>' +
    '<div class="produto">' + dados.produto + '</div>' +
    '<div class="peso"><span>PESO LÍQUIDO</span>' + pesoEtiqueta(pesoPacote) + '</div>' +
    '<table class="datas">' +
      '<tr><td>FABRICAÇÃO</td><td>' + dados.fabricacao + '</td></tr>' +
      '<tr><td>VALIDADE</td><td>' + dados.validade + '</td></tr>' +
      '<tr><td>LOTE</td><td>' + dados.lote + '</td></tr>' +
    '</table>' +
    rodape() +
  '</div>'
}

function etiquetaCaixa(dados, caixa, pesoPacote) {
  return '<div class="etiqueta caixa">' +
    '<div class="marca">RED GOLD</div>' +
    '<div class="tipo-carne">CARNE BOVINA CONGELADA</div>' +
    '<div class="produto">' + dados.produto + '</div>' +
    '<div class="peso"><span>PESO LÍQUIDO</span>' + pesoEtiqueta(caixa.peso) + '</div>' +
    '<div class="conteudo">CONTÉM ' + caixa.pacotes + ' PACOTE' + (caixa.pacotes > 1 ? 'S' : '') +
      ' DE ' + pesoEtiqueta(pesoPacote) + '</div>' +
    '<table class="datas">' +
      '<tr><td>FABRICAÇÃO</td><td>' + dados.fabricacao + '</td></tr>' +
      '<tr><td>VALIDADE</td><td>' + dados.validade + '</td></tr>' +
      '<tr><td>LOTE</td><td>' + dados.lote + '</td></tr>' +
    '</table>' +
    '<div class="numero-caixa">CAIXA ' + caixa.numero + ' DE ' + caixa.total + '</div>' +
    rodape() +
  '</div>'
}

function montarEtiquetas() {
  const tipo = document.getElementById('tipo').value
  const dados = dadosComuns()
  const pesoPacote = Math.round((producao.peso / producao.embalagens) * 100) / 100
  let html = ''
  let quantidade = 0

  if (tipo === 'pacote') {
    for (let i = 0; i < producao.embalagens; i++) {
      html += etiquetaPacote(dados, pesoPacote)
    }
    quantidade = producao.embalagens
  } else {
    const caixas = montarCaixas(producao.embalagens, producao.peso)
    for (const caixa of caixas) {
      html += etiquetaCaixa(dados, caixa, pesoPacote)
    }
    quantidade = caixas.length
  }

  document.getElementById('etiquetas').innerHTML = html
  document.getElementById('tamanho-pagina').textContent =
    '@page { size: ' + TAMANHOS[tipo] + '; margin: 0; }'
  document.getElementById('quantidade').textContent =
    quantidade + (quantidade === 1 ? ' etiqueta' : ' etiquetas') + ' para imprimir.'
}

async function carregarProducao() {
  if (!producaoId) {
    mostrarErro('erro', 'Produção não informada.')
    document.getElementById('controles').hidden = true
    return
  }
  try {
    producao = await api('GET', '/producao/' + producaoId)
    document.getElementById('link-voltar').href = '/lote.html?id=' + producao.lote_id
    document.getElementById('descricao-producao').textContent =
      producao.produto + ' - ' + producao.embalagens + ' embalagens, ' + formatarPeso(producao.peso) +
      ' (lote ' + producao.lote_id + ')'
    montarEtiquetas()
  } catch (erro) {
    document.getElementById('controles').hidden = true
    mostrarErro('erro', semConexao(erro) ? 'Sem conexão e esta produção ainda não foi aberta neste aparelho.' : erro.message)
  }
}

document.getElementById('tipo').addEventListener('change', montarEtiquetas)

document.getElementById('form-etiquetas').addEventListener('submit', (evento) => {
  evento.preventDefault()
  window.print()
})

carregarProducao()
