const loteId = Number(new URLSearchParams(location.search).get('id'))
const CHAVE_PENDENTES = 'quartosPendentes'

let lote = null
let produtos = []
let notaEditada = false

const CAMPOS_NOTA = ['numero', 'emitente', 'emissao', 'pecas', 'peso', 'valor']
const NOMES_CAMPOS = {
  numero: 'número',
  emitente: 'emitente',
  emissao: 'emissão',
  pecas: 'peças',
  peso: 'peso',
  valor: 'valor'
}

function lerPendentes() {
  try {
    const lista = JSON.parse(localStorage.getItem(CHAVE_PENDENTES))
    return Array.isArray(lista) ? lista : []
  } catch (erro) {
    return []
  }
}

function salvarPendentes(lista) {
  localStorage.setItem(CHAVE_PENDENTES, JSON.stringify(lista))
}

function pendentesDesteLote() {
  return lerPendentes().filter((quarto) => quarto.loteId === loteId)
}

function guardarPendente(quarto) {
  const lista = lerPendentes()
  lista.push(quarto)
  salvarPendentes(lista)
}

function removerPendente(id) {
  salvarPendentes(lerPendentes().filter((quarto) => quarto.id !== id))
}

async function enviarPendentes() {
  if (!navigator.onLine) return
  const lista = lerPendentes()
  if (lista.length === 0) return
  let enviouAlgum = false
  for (const quarto of lista) {
    try {
      await api('POST', '/lotes/' + quarto.loteId + '/quartos', quarto)
      removerPendente(quarto.id)
      enviouAlgum = true
    } catch (erro) {
      if (semConexao(erro)) {
        break
      }
      removerPendente(quarto.id)
      alert('Quarto de ' + quarto.peso + ' kg foi recusado: ' + erro.message)
    }
  }
  if (enviouAlgum) {
    await carregarLote()
  }
}

function mostrarResumo() {
  const pendentes = pendentesDesteLote()
  const pesoPendente = pendentes.reduce((soma, quarto) => soma + quarto.peso, 0)
  document.getElementById('titulo').textContent = 'Lote ' + lote.id + ' - ' + formatarData(lote.chegada)
  document.getElementById('status').innerHTML = badgeStatus(lote.status)
  document.getElementById('resumo-quartos').textContent = lote.quantidadeQuartos + pendentes.length
  document.getElementById('resumo-chegada').textContent = formatarPeso(lote.pesoChegada + pesoPendente)
  document.getElementById('resumo-perda').textContent = formatarPeso(lote.pesoPerda)
  document.getElementById('resumo-percentual').textContent = formatarPercentual(lote.percentualPerda)
  document.getElementById('resumo-final').textContent = formatarPeso(lote.pesoFinal)
}

function mostrarQuartos() {
  const lista = document.getElementById('lista-quartos')
  const pendentes = pendentesDesteLote()
  const aviso = document.getElementById('aviso-pendentes')
  aviso.hidden = pendentes.length === 0
  aviso.textContent = pendentes.length + ' quarto(s) aguardando conexão para enviar.'

  lista.innerHTML = ''
  const podeExcluir = lote.status !== 'Finalizado'

  for (const quarto of pendentes.slice().reverse()) {
    const linha = document.createElement('tr')
    linha.innerHTML =
      '<td>' + quarto.tipo + ' <span class="badge pendente">pendente</span></td>' +
      '<td class="numero">' + formatarPeso(quarto.peso) + '</td>' +
      '<td class="numero"><button class="secundario pequeno">Excluir</button></td>'
    linha.querySelector('button').addEventListener('click', () => {
      removerPendente(quarto.id)
      mostrarResumo()
      mostrarQuartos()
    })
    lista.appendChild(linha)
  }

  for (const quarto of lote.quartos) {
    const linha = document.createElement('tr')
    linha.innerHTML =
      '<td>' + quarto.tipo + '</td>' +
      '<td class="numero">' + formatarPeso(quarto.peso) + '</td>' +
      '<td class="numero">' + (podeExcluir ? '<button class="secundario pequeno">Excluir</button>' : '') + '</td>'
    if (podeExcluir) {
      linha.querySelector('button').addEventListener('click', async () => {
        if (!confirm('Excluir este quarto?')) return
        try {
          await api('DELETE', '/quartos/' + quarto.id)
          await carregarLote()
        } catch (erro) {
          mostrarErro('erro', semConexao(erro) ? 'Sem conexão: não foi possível excluir.' : erro.message)
        }
      })
    }
    lista.appendChild(linha)
  }

  if (lista.children.length === 0) {
    lista.innerHTML = '<tr><td colspan="3" class="vazio">Nenhum quarto lançado.</td></tr>'
  }
}

function mostrarProducao() {
  const lista = document.getElementById('lista-producao')
  lista.innerHTML = ''
  const podeExcluir = lote.status === 'Em processamento'

  for (const registro of lote.producao) {
    const linha = document.createElement('tr')
    linha.innerHTML =
      '<td>' + formatarData(registro.data) + '</td>' +
      '<td>' + escapar(registro.produto) + '</td>' +
      '<td class="numero">' + registro.embalagens + '</td>' +
      '<td class="numero">' + formatarPeso(registro.peso) + '</td>' +
      '<td class="numero">' +
        '<a class="botao-link" href="/etiquetas.html?producao=' + registro.id + '">Etiquetas</a> ' +
        (podeExcluir ? '<button class="secundario pequeno">Excluir</button>' : '') +
      '</td>'
    if (podeExcluir) {
      linha.querySelector('button').addEventListener('click', async () => {
        if (!confirm('Excluir esta produção?')) return
        try {
          await api('DELETE', '/producao/' + registro.id)
          await carregarLote()
        } catch (erro) {
          mostrarErro('erro', semConexao(erro) ? 'Sem conexão: não foi possível excluir.' : erro.message)
        }
      })
    }
    lista.appendChild(linha)
  }

  if (lote.producao.length === 0) {
    lista.innerHTML = '<tr><td colspan="5" class="vazio">Nenhuma produção lançada.</td></tr>'
  }
}

function campoNota(nome) {
  return document.getElementById('nota-' + nome)
}

function comSinal(valor, formatar) {
  if (valor > 0) return '+' + formatar(valor)
  return formatar(valor)
}

function atualizarJustificativa() {
  const peso = Number(campoNota('peso').value)
  let precisa = false
  if (peso > 0) {
    const percentual = Math.abs((lote.pesoChegada - peso) / peso * 100)
    precisa = Math.round(percentual * 100) / 100 > 0.5
  }
  const temTexto = campoNota('justificativa').value.trim() !== ''
  document.getElementById('campo-justificativa').hidden = !precisa && !temTexto
}

function mostrarNota() {
  const finalizado = lote.status === 'Finalizado'
  document.getElementById('form-leitura').hidden = finalizado
  document.getElementById('botao-salvar-nota').hidden = finalizado
  for (const nome of CAMPOS_NOTA.concat('justificativa')) {
    campoNota(nome).disabled = finalizado
  }

  if (lote.nota && !notaEditada) {
    for (const nome of CAMPOS_NOTA) {
      campoNota(nome).value = lote.nota[nome]
      campoNota(nome).classList.remove('lido')
    }
    campoNota('justificativa').value = lote.nota.justificativa || ''
  }
  atualizarJustificativa()
  mostrarComparativo()
}

function mostrarComparativo() {
  const comparativo = lote.comparativo
  document.getElementById('comparativo').hidden = !comparativo
  if (!comparativo) return

  const linhas = [
    ['Peças', comparativo.pecasNf, comparativo.pecasRecebidas, comSinal(comparativo.diferencaPecas, String)],
    ['Peso', formatarPeso(comparativo.pesoNf), formatarPeso(comparativo.pesoBalanca),
      comSinal(comparativo.diferencaPeso, formatarPeso) + ' (' + comSinal(comparativo.percentualPeso, formatarPercentual) + ')'],
    ['Valor', formatarDinheiro(comparativo.valorNf), formatarDinheiro(comparativo.valorPelaBalanca),
      comSinal(comparativo.diferencaValor, formatarDinheiro)]
  ]
  const lista = document.getElementById('lista-comparativo')
  lista.innerHTML = ''
  for (const linha of linhas) {
    const tr = document.createElement('tr')
    tr.innerHTML =
      '<td>' + linha[0] + '</td>' +
      '<td class="numero">' + linha[1] + '</td>' +
      '<td class="numero">' + linha[2] + '</td>' +
      '<td class="numero">' + linha[3] + '</td>'
    lista.appendChild(tr)
  }

  let texto = 'Preço da nota: ' + formatarDinheiro(comparativo.precoKg) + ' por kg. '
  if (comparativo.diferencaValor < 0) {
    texto += 'Pelo peso da balança a nota cobra ' + formatarDinheiro(-comparativo.diferencaValor) + ' a mais do que chegou. '
  } else if (comparativo.diferencaValor > 0) {
    texto += 'Pelo peso da balança chegou ' + formatarDinheiro(comparativo.diferencaValor) + ' a mais do que a nota cobra. '
  }
  const resultado = document.getElementById('resultado-comparativo')
  if (comparativo.precisaJustificativa) {
    resultado.innerHTML = escapar(texto) + '<span class="fora">Diferença de peso acima de 0,5%.</span>'
  } else {
    resultado.innerHTML = escapar(texto) + '<span class="dentro">Peso dentro do limite de 0,5%.</span>'
  }
  if (comparativo.diferencaPecas !== 0) {
    resultado.innerHTML += ' <span class="fora">Quantidade de peças não bate com a nota.</span>'
  }
}

function lerArquivoBase64(arquivo) {
  return new Promise((resolve, reject) => {
    const leitor = new FileReader()
    leitor.onload = () => resolve(leitor.result.split(',')[1])
    leitor.onerror = () => reject(new Error('Não foi possível abrir o arquivo'))
    leitor.readAsDataURL(arquivo)
  })
}

function avisoLeitura(mensagem) {
  const aviso = document.getElementById('aviso-leitura')
  aviso.textContent = mensagem || ''
  aviso.hidden = !mensagem
}

function mostrarBotoes() {
  const recebendo = lote.status === 'Recebendo'
  const processando = lote.status === 'Em processamento'
  const finalizado = lote.status === 'Finalizado'

  document.getElementById('form-quarto').hidden = finalizado
  document.getElementById('botao-concluir').hidden = !recebendo
  document.getElementById('secao-perda').hidden = !processando
  document.getElementById('form-producao').hidden = !processando
  document.getElementById('botao-finalizar').hidden = !processando
  document.getElementById('botao-reabrir').hidden = !finalizado

  if (lote.pesoPerda !== null) {
    document.getElementById('peso-perda').value = lote.pesoPerda
  }
}

function montarOpcoesProdutos() {
  const select = document.getElementById('produto')
  select.innerHTML = '<option value="">Selecione...</option>'
  for (const produto of produtos) {
    if (!produto.ativo) continue
    const opcao = document.createElement('option')
    opcao.value = produto.id
    opcao.textContent = produto.nome
    select.appendChild(opcao)
  }
}

async function carregarLote() {
  try {
    lote = await api('GET', '/lotes/' + loteId)
    mostrarErro('erro', '')
    mostrarResumo()
    mostrarQuartos()
    mostrarProducao()
    mostrarNota()
    mostrarBotoes()
  } catch (erro) {
    mostrarErro('erro', semConexao(erro) ? 'Sem conexão e este lote ainda não foi aberto neste aparelho.' : erro.message)
  }
}

async function carregarProdutos() {
  try {
    produtos = await api('GET', '/produtos')
    montarOpcoesProdutos()
  } catch (erro) {
    produtos = []
  }
}

document.getElementById('form-quarto').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  mostrarErro('erro-quarto', '')
  const campoPeso = document.getElementById('peso')
  const quarto = {
    id: crypto.randomUUID(),
    loteId: loteId,
    tipo: document.getElementById('tipo').value,
    peso: Number(campoPeso.value)
  }
  if (!quarto.peso || quarto.peso <= 0) {
    mostrarErro('erro-quarto', 'Informe o peso.')
    return
  }

  if (!navigator.onLine) {
    guardarPendente(quarto)
    campoPeso.value = ''
    campoPeso.focus()
    mostrarResumo()
    mostrarQuartos()
    return
  }

  try {
    await api('POST', '/lotes/' + loteId + '/quartos', quarto)
    campoPeso.value = ''
    campoPeso.focus()
    await carregarLote()
  } catch (erro) {
    if (semConexao(erro)) {
      guardarPendente(quarto)
      campoPeso.value = ''
      campoPeso.focus()
      mostrarResumo()
      mostrarQuartos()
    } else {
      mostrarErro('erro-quarto', erro.message)
    }
  }
})

document.getElementById('botao-concluir').addEventListener('click', async () => {
  if (pendentesDesteLote().length > 0) {
    mostrarErro('erro', 'Aguarde o envio dos quartos pendentes antes de concluir.')
    return
  }
  if (!confirm('Concluir o recebimento? Depois disso o lote vai para processamento.')) return
  try {
    await api('POST', '/lotes/' + loteId + '/concluir')
    await carregarLote()
  } catch (erro) {
    mostrarErro('erro', semConexao(erro) ? 'Sem conexão: tente de novo quando a rede voltar.' : erro.message)
  }
})

document.getElementById('form-perda').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  mostrarErro('erro-perda', '')
  try {
    await api('PUT', '/lotes/' + loteId + '/perda', {
      pesoPerda: Number(document.getElementById('peso-perda').value)
    })
    await carregarLote()
  } catch (erro) {
    mostrarErro('erro-perda', semConexao(erro) ? 'Sem conexão: tente de novo quando a rede voltar.' : erro.message)
  }
})

document.getElementById('form-producao').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  mostrarErro('erro-producao', '')
  try {
    await api('POST', '/producao', {
      loteId: loteId,
      produtoId: Number(document.getElementById('produto').value),
      embalagens: Number(document.getElementById('embalagens').value),
      peso: Number(document.getElementById('peso-producao').value)
    })
    document.getElementById('embalagens').value = ''
    document.getElementById('peso-producao').value = ''
    await carregarLote()
  } catch (erro) {
    mostrarErro('erro-producao', semConexao(erro) ? 'Sem conexão: tente de novo quando a rede voltar.' : erro.message)
  }
})

document.getElementById('botao-finalizar').addEventListener('click', async () => {
  if (!confirm('Finalizar o lote? Depois disso nada mais pode ser alterado.')) return
  try {
    await api('POST', '/lotes/' + loteId + '/finalizar')
    await carregarLote()
  } catch (erro) {
    mostrarErro('erro', semConexao(erro) ? 'Sem conexão: tente de novo quando a rede voltar.' : erro.message)
  }
})

document.getElementById('botao-reabrir').addEventListener('click', async () => {
  if (!confirm('Reabrir o lote?')) return
  try {
    await api('POST', '/lotes/' + loteId + '/reabrir')
    await carregarLote()
  } catch (erro) {
    mostrarErro('erro', semConexao(erro) ? 'Sem conexão: tente de novo quando a rede voltar.' : erro.message)
  }
})

document.getElementById('form-leitura').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  avisoLeitura('')
  const arquivo = document.getElementById('arquivo-nota').files[0]
  if (!arquivo) {
    avisoLeitura('Escolha o PDF da nota.')
    return
  }
  if (arquivo.size > 10 * 1024 * 1024) {
    avisoLeitura('O PDF passa de 10 MB.')
    return
  }

  const botao = document.getElementById('botao-ler')
  botao.disabled = true
  botao.textContent = 'Lendo...'
  try {
    const pdf = await lerArquivoBase64(arquivo)
    const dados = await api('POST', '/lotes/' + loteId + '/nota/ler', { pdf: pdf })
    const faltando = []
    for (const nome of CAMPOS_NOTA) {
      if (dados[nome] === null || dados[nome] === undefined) {
        faltando.push(NOMES_CAMPOS[nome])
        continue
      }
      campoNota(nome).value = dados[nome]
      campoNota(nome).classList.add('lido')
    }
    notaEditada = true
    atualizarJustificativa()
    let mensagem = 'Campos em amarelo foram lidos do PDF. Confira antes de salvar.'
    if (faltando.length > 0) {
      mensagem += ' Não consegui ler: ' + faltando.join(', ') + '.'
    }
    avisoLeitura(mensagem)
  } catch (erro) {
    avisoLeitura(semConexao(erro) ? 'Sem conexão: a leitura com IA precisa de internet.' : erro.message)
  } finally {
    botao.disabled = false
    botao.textContent = 'Ler com IA'
  }
})

document.getElementById('form-nota').addEventListener('input', (evento) => {
  notaEditada = true
  evento.target.classList.remove('lido')
  atualizarJustificativa()
})

document.getElementById('form-nota').addEventListener('submit', async (evento) => {
  evento.preventDefault()
  mostrarErro('erro-nota', '')
  try {
    await api('PUT', '/lotes/' + loteId + '/nota', {
      numero: campoNota('numero').value,
      emitente: campoNota('emitente').value,
      emissao: campoNota('emissao').value,
      pecas: Number(campoNota('pecas').value),
      peso: Number(campoNota('peso').value),
      valor: Number(campoNota('valor').value),
      justificativa: campoNota('justificativa').value
    })
    notaEditada = false
    avisoLeitura('')
    await carregarLote()
  } catch (erro) {
    if (!semConexao(erro) && erro.message.includes('justificativa')) {
      document.getElementById('campo-justificativa').hidden = false
    }
    mostrarErro('erro-nota', semConexao(erro) ? 'Sem conexão: tente de novo quando a rede voltar.' : erro.message)
  }
})

window.addEventListener('online', enviarPendentes)

carregarProdutos()
carregarLote().then(enviarPendentes)
