// Apaga os lotes, produção, saídas e notas e coloca dados fictícios dos últimos 2 meses,
// para demonstração. Os produtos cadastrados continuam.
//
//   npm run demo

const db = require('./banco')

// Números "aleatórios" sempre iguais, para a demonstração sair igual toda vez
let semente = 20261209
function aleatorio() {
  semente = (semente * 1103515245 + 12345) % 2147483648
  return semente / 2147483648
}

function entre(minimo, maximo) {
  return minimo + aleatorio() * (maximo - minimo)
}

function inteiroEntre(minimo, maximo) {
  return Math.floor(entre(minimo, maximo + 1))
}

function arredondar(valor) {
  return Math.round(valor * 100) / 100
}

function dataHora(data, hora, minuto) {
  const nova = new Date(data)
  nova.setHours(hora, minuto, 0, 0)
  return nova
}

function somarDias(data, dias) {
  const nova = new Date(data)
  nova.setDate(nova.getDate() + dias)
  return nova
}

function dataIso(data) {
  const ano = data.getFullYear()
  const mes = String(data.getMonth() + 1).padStart(2, '0')
  const dia = String(data.getDate()).padStart(2, '0')
  return ano + '-' + mes + '-' + dia
}

// Quanto de cada corte sai do peso final e o peso de cada embalagem
const cortes = {
  'Carne moída': { parte: 0.14, pacote: 2 },
  'Acém': { parte: 0.12, pacote: 1 },
  'Coxão mole': { parte: 0.09, pacote: 1 },
  'Contrafilé': { parte: 0.08, pacote: 1 },
  'Patinho': { parte: 0.08, pacote: 1 },
  'Costela': { parte: 0.08, pacote: 2 },
  'Coxão duro': { parte: 0.07, pacote: 1 },
  'Alcatra': { parte: 0.07, pacote: 1 },
  'Músculo': { parte: 0.07, pacote: 2 },
  'Lagarto': { parte: 0.04, pacote: 1 },
  'Fraldinha': { parte: 0.03, pacote: 1 },
  'Maminha': { parte: 0.03, pacote: 1 },
  'Picanha': { parte: 0.03, pacote: 1 },
  'Filé mignon': { parte: 0.03, pacote: 1 },
  'Cupim': { parte: 0.02, pacote: 1 }
}

const fornecedores = [
  { nome: 'Frigorífico Vale do Boi Ltda', numero: 45210 },
  { nome: 'Frigorífico Santa Clara Ltda', numero: 18733 },
  { nome: 'Carnes Pantanal S.A.', numero: 90412 }
]

function limparBanco() {
  db.exec('DELETE FROM notas')
  db.exec('DELETE FROM saidas')
  db.exec('DELETE FROM producao')
  db.exec('DELETE FROM quartos')
  db.exec('DELETE FROM lotes')
  db.exec("DELETE FROM sqlite_sequence WHERE name IN ('notas', 'saidas', 'producao', 'lotes')")
  db.exec('UPDATE produtos SET ativo = 1')
}

function idDoProduto() {
  const ids = {}
  for (const produto of db.prepare('SELECT * FROM produtos').all()) {
    ids[produto.nome] = produto.id
  }
  for (const nome of Object.keys(cortes)) {
    if (!ids[nome]) {
      ids[nome] = db.prepare('INSERT INTO produtos (nome) VALUES (?)').run(nome).lastInsertRowid
    }
  }
  return ids
}

// Dias de chegada: terça e sexta, de 09/10 até hoje
function diasDeChegada(hoje) {
  const dias = []
  let dia = somarDias(hoje, -61)
  while (dia <= hoje) {
    if (dia.getDay() === 2 || dia.getDay() === 5) {
      dias.push(new Date(dia))
    }
    dia = somarDias(dia, 1)
  }
  // Hoje também chega um caminhão, para mostrar o recebimento na apresentação
  if (dias[dias.length - 1].toDateString() !== hoje.toDateString()) {
    dias.push(new Date(hoje))
  }
  return dias
}

function lancarQuartos(loteId, chegada, quantidade) {
  const inserir = db.prepare('INSERT INTO quartos (id, lote_id, tipo, peso, criado_em) VALUES (?, ?, ?, ?, ?)')
  let pesoTotal = 0
  for (let i = 0; i < quantidade; i++) {
    const tipo = i % 2 === 0 ? 'Dianteiro' : 'Traseiro'
    const peso = tipo === 'Dianteiro' ? arredondar(entre(86, 104)) : arredondar(entre(95, 118))
    const horario = new Date(chegada.getTime() + i * 90 * 1000)
    inserir.run(crypto.randomUUID(), loteId, tipo, peso, horario.toISOString())
    pesoTotal += peso
  }
  return arredondar(pesoTotal)
}

function lancarNota(loteId, chegada, quantidade, pesoChegada, comDiferenca) {
  const fornecedor = fornecedores[inteiroEntre(0, fornecedores.length - 1)]
  fornecedor.numero += inteiroEntre(3, 40)

  // A NF normalmente pesa um pouco mais que a balança (perda de líquido no transporte)
  let percentual = entre(0.05, 0.4)
  let justificativa = null
  if (comDiferenca) {
    percentual = entre(0.8, 1.2)
    justificativa = 'Conferido com o motorista: quartos perderam líquido na viagem. Fornecedor avisado.'
  }
  const peso = arredondar(pesoChegada * (1 + percentual / 100))
  const precoKg = arredondar(entre(21.4, 23.2))
  const valor = arredondar(peso * precoKg)

  db.prepare(`
    INSERT INTO notas (lote_id, numero, emitente, emissao, pecas, peso, valor, justificativa, criada_em)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    loteId,
    '000.' + String(fornecedor.numero).padStart(6, '0').replace(/(\d{3})(\d{3})/, '$1.$2'),
    fornecedor.nome,
    dataIso(somarDias(chegada, -1)),
    quantidade,
    peso,
    valor,
    justificativa,
    dataHora(chegada, 11, 20).toISOString()
  )
}

function lancarProducao(loteId, chegada, pesoFinal, ids, saldo, parcial) {
  const inserir = db.prepare('INSERT INTO producao (lote_id, produto_id, embalagens, peso, data) VALUES (?, ?, ?, ?, ?)')
  const nomes = Object.keys(cortes)
  const quantos = parcial ? 6 : nomes.length
  nomes.slice(0, quantos).forEach((nome, posicao) => {
    const corte = cortes[nome]
    const pesoCorte = pesoFinal * corte.parte * entre(0.92, 1.02)
    const embalagens = Math.max(1, Math.round(pesoCorte / corte.pacote))
    const peso = embalagens * corte.pacote
    const dia = somarDias(chegada, posicao < 8 ? 1 : 2)
    const data = dataHora(dia, 8 + (posicao % 8), inteiroEntre(0, 59))
    inserir.run(loteId, ids[nome], embalagens, peso, data.toISOString())
    saldo[nome] = (saldo[nome] || 0) + embalagens
  })
}

function lancarSaidas(diaVenda, ids, saldo) {
  const inserir = db.prepare('INSERT INTO saidas (produto_id, embalagens, peso, data) VALUES (?, ?, ?, ?)')
  for (const nome of Object.keys(saldo)) {
    if (saldo[nome] <= 0 || aleatorio() < 0.35) continue
    const embalagens = Math.max(1, Math.floor(saldo[nome] * entre(0.3, 0.6)))
    const peso = embalagens * cortes[nome].pacote
    const data = dataHora(diaVenda, inteiroEntre(9, 17), inteiroEntre(0, 59))
    inserir.run(ids[nome], embalagens, peso, data.toISOString())
    saldo[nome] -= embalagens
  }
}

function gerar() {
  const hoje = new Date()
  hoje.setHours(0, 0, 0, 0)
  const dias = diasDeChegada(hoje)
  const ids = idDoProduto()
  const saldo = {}

  const inserirLote = db.prepare(`
    INSERT INTO lotes (chegada, recebimento_concluido, peso_perda, finalizado) VALUES (?, ?, ?, ?)
  `)

  dias.forEach((dia, posicao) => {
    const ultimo = posicao === dias.length - 1
    const penultimo = posicao === dias.length - 2
    const chegada = dataHora(dia, inteiroEntre(6, 8), inteiroEntre(0, 59))

    if (ultimo) {
      // Caminhão de hoje: ainda descarregando
      const loteId = inserirLote.run(chegada.toISOString(), 0, null, 0).lastInsertRowid
      lancarQuartos(loteId, chegada, 12)
      return
    }

    const quantidade = inteiroEntre(14, 22) * 2
    const loteId = inserirLote.run(chegada.toISOString(), 1, null, 0).lastInsertRowid
    const pesoChegada = lancarQuartos(loteId, chegada, quantidade)

    if (penultimo) {
      // Lote em processamento e ainda sem nota: serve para mostrar a leitura da NF com IA
      lancarProducao(loteId, chegada, pesoChegada * 0.79, ids, saldo, true)
      return
    }

    lancarNota(loteId, chegada, quantidade, pesoChegada, posicao === 4 || posicao === 11)

    const pesoPerda = arredondar(pesoChegada * entre(0.19, 0.23))
    lancarProducao(loteId, chegada, pesoChegada - pesoPerda, ids, saldo, false)
    db.prepare('UPDATE lotes SET peso_perda = ?, finalizado = 1 WHERE id = ?').run(pesoPerda, loteId)

    // Vendas nos dias seguintes à produção
    lancarSaidas(somarDias(dia, 2), ids, saldo)
    if (somarDias(dia, 3) < hoje) {
      lancarSaidas(somarDias(dia, 3), ids, saldo)
    }
  })
}

db.exec('BEGIN')
try {
  limparBanco()
  gerar()
  db.exec('COMMIT')
} catch (erro) {
  db.exec('ROLLBACK')
  throw erro
}

const total = (tabela) => db.prepare('SELECT COUNT(*) AS n FROM ' + tabela).get().n
console.log('Dados de demonstração criados:')
console.log('  lotes: ' + total('lotes'))
console.log('  quartos: ' + total('quartos'))
console.log('  notas fiscais: ' + total('notas'))
console.log('  produção: ' + total('producao'))
console.log('  saídas: ' + total('saidas'))
