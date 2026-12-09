const test = require('node:test')
const assert = require('node:assert')
const { montarCaixas, calcularValidade } = require('../public/js/caixas')

test('45 pacotes de 1 kg dão 3 caixas, a última com 5 pacotes', () => {
  const caixas = montarCaixas(45, 45)
  assert.strictEqual(caixas.length, 3)
  assert.deepStrictEqual(caixas[0], { numero: 1, total: 3, pacotes: 20, peso: 20 })
  assert.deepStrictEqual(caixas[2], { numero: 3, total: 3, pacotes: 5, peso: 5 })
})

test('pacotes de 2 kg: 10 por caixa', () => {
  const caixas = montarCaixas(20, 40)
  assert.strictEqual(caixas.length, 2)
  assert.strictEqual(caixas[0].pacotes, 10)
  assert.strictEqual(caixas[1].peso, 20)
})

test('pacote maior que 20 kg vai sozinho na caixa', () => {
  const caixas = montarCaixas(2, 50)
  assert.strictEqual(caixas.length, 2)
  assert.strictEqual(caixas[0].pacotes, 1)
  assert.strictEqual(caixas[0].peso, 25)
})

test('peso quebrado não perde centavo de kg', () => {
  const caixas = montarCaixas(3, 2.5)
  assert.strictEqual(caixas.length, 1)
  assert.strictEqual(caixas[0].peso, 2.5)
})

test('validade é 12 meses menos 1 dia', () => {
  assert.strictEqual(calcularValidade(new Date(2026, 11, 7)).toDateString(), new Date(2027, 11, 6).toDateString())
  assert.strictEqual(calcularValidade(new Date(2026, 2, 1)).toDateString(), new Date(2027, 1, 28).toDateString())
})
