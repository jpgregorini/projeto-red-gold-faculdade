const PESO_CAIXA = 20

function arredondarPeso(valor) {
  return Math.round(valor * 100) / 100
}

// Divide os pacotes de uma produção em caixas de até 20 kg.
// A última caixa pode sair com menos pacotes.
function montarCaixas(embalagens, pesoTotal) {
  const pesoPacote = pesoTotal / embalagens
  const porCaixa = Math.max(1, Math.floor(PESO_CAIXA / pesoPacote + 0.000001))
  const total = Math.ceil(embalagens / porCaixa)
  const caixas = []
  let restantes = embalagens
  let pesoUsado = 0

  for (let numero = 1; numero <= total; numero++) {
    const pacotes = Math.min(porCaixa, restantes)
    let peso = arredondarPeso(pacotes * pesoPacote)
    if (numero === total) {
      peso = arredondarPeso(pesoTotal - pesoUsado)
    }
    caixas.push({ numero: numero, total: total, pacotes: pacotes, peso: peso })
    restantes -= pacotes
    pesoUsado += peso
  }
  return caixas
}

function calcularValidade(fabricacao) {
  const validade = new Date(fabricacao.getFullYear() + 1, fabricacao.getMonth(), fabricacao.getDate())
  // 01/03 + 12 meses cai em 01/03; menos um dia fica no último dia de fevereiro
  validade.setDate(validade.getDate() - 1)
  return validade
}

if (typeof module !== 'undefined') {
  module.exports = { montarCaixas, calcularValidade }
}
