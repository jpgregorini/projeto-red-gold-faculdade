// Limite de diferença entre o peso da NF e o da balança (0,5%).
// Passou disso, quem salva a nota tem que escrever uma justificativa.
const LIMITE_PERCENTUAL = 0.5

function arredondar(valor) {
  return Math.round(valor * 100) / 100
}

function compararNota(nota, quantidadeQuartos, pesoChegada) {
  const diferencaPeso = arredondar(pesoChegada - nota.peso)
  const percentualPeso = arredondar((diferencaPeso / nota.peso) * 100)
  const precoKg = arredondar(nota.valor / nota.peso)
  const valorPelaBalanca = arredondar((nota.valor / nota.peso) * pesoChegada)

  return {
    pecasNf: nota.pecas,
    pecasRecebidas: quantidadeQuartos,
    diferencaPecas: quantidadeQuartos - nota.pecas,
    pesoNf: nota.peso,
    pesoBalanca: pesoChegada,
    diferencaPeso: diferencaPeso,
    percentualPeso: percentualPeso,
    precisaJustificativa: Math.abs(percentualPeso) > LIMITE_PERCENTUAL,
    valorNf: nota.valor,
    precoKg: precoKg,
    valorPelaBalanca: valorPelaBalanca,
    diferencaValor: arredondar(valorPelaBalanca - nota.valor)
  }
}

module.exports = { compararNota, LIMITE_PERCENTUAL }
