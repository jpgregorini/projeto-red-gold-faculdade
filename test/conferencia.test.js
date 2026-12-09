const test = require('node:test')
const assert = require('node:assert')
const { compararNota } = require('../conferencia')

const nota = { pecas: 40, peso: 1000, valor: 20000 }

test('diferença de 0,5% no peso não pede justificativa', () => {
  const resultado = compararNota(nota, 40, 995)
  assert.strictEqual(resultado.diferencaPeso, -5)
  assert.strictEqual(resultado.percentualPeso, -0.5)
  assert.strictEqual(resultado.precisaJustificativa, false)
})

test('diferença acima de 0,5% pede justificativa', () => {
  const resultado = compararNota(nota, 40, 994)
  assert.strictEqual(resultado.precisaJustificativa, true)
})

test('valor pelo peso da balança', () => {
  const resultado = compararNota(nota, 38, 970)
  assert.strictEqual(resultado.precoKg, 20)
  assert.strictEqual(resultado.valorPelaBalanca, 19400)
  assert.strictEqual(resultado.diferencaValor, -600)
  assert.strictEqual(resultado.diferencaPecas, -2)
})

test('lote sem quartos não quebra a conta', () => {
  const resultado = compararNota(nota, 0, 0)
  assert.strictEqual(resultado.diferencaPeso, -1000)
  assert.strictEqual(resultado.percentualPeso, -100)
  assert.strictEqual(resultado.valorPelaBalanca, 0)
})
