const express = require('express')
const db = require('../banco')
const { compararNota } = require('../conferencia')
const { lerNotaComIa, iaConfigurada } = require('../leitor-nf')

const rotas = express.Router()

const LIMITE_PDF = 10 * 1024 * 1024

function buscarLote(id) {
  return db.prepare('SELECT * FROM lotes WHERE id = ?').get(id)
}

function buscarNota(loteId) {
  return db.prepare('SELECT * FROM notas WHERE lote_id = ?').get(loteId) || null
}

function pesoRecebido(loteId) {
  return db.prepare(`
    SELECT COUNT(*) AS quantidade, COALESCE(SUM(peso), 0) AS peso
    FROM quartos WHERE lote_id = ?
  `).get(loteId)
}

function conferenciaDoLote(loteId) {
  const nota = buscarNota(loteId)
  if (!nota) {
    return { nota: null, comparativo: null }
  }
  const recebido = pesoRecebido(loteId)
  return { nota: nota, comparativo: compararNota(nota, recebido.quantidade, recebido.peso) }
}

function dataValida(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto || '')) return false
  const data = new Date(texto + 'T00:00:00')
  return !isNaN(data) && data.toISOString().slice(0, 10) === texto
}

rotas.post('/lotes/:id/nota/ler', async (req, res) => {
  const lote = buscarLote(req.params.id)
  if (!lote) {
    return res.status(404).json({ erro: 'Lote não encontrado' })
  }

  const pdf = req.body.pdf
  if (typeof pdf !== 'string' || !pdf.startsWith('JVBERi')) {
    return res.status(400).json({ erro: 'Envie o arquivo PDF da nota' })
  }
  if (Buffer.byteLength(pdf, 'base64') > LIMITE_PDF) {
    return res.status(400).json({ erro: 'O PDF passa de 10 MB' })
  }
  if (!iaConfigurada()) {
    return res.status(503).json({ erro: 'Leitura com IA não está configurada. Preencha os campos à mão.' })
  }

  try {
    const dados = await lerNotaComIa(pdf)
    res.json(dados)
  } catch (erro) {
    // Não registrar o conteúdo do PDF nem os dados lidos, só o tipo do erro
    console.log('Falha ao ler NF com IA:', erro.constructor.name, erro.status || '')
    res.status(503).json({ erro: 'Não foi possível ler a nota com IA. Preencha os campos à mão.' })
  }
})

rotas.put('/lotes/:id/nota', (req, res) => {
  const lote = buscarLote(req.params.id)
  if (!lote) {
    return res.status(404).json({ erro: 'Lote não encontrado' })
  }
  if (lote.finalizado) {
    return res.status(400).json({ erro: 'Lote finalizado não pode ser alterado' })
  }

  const numero = String(req.body.numero || '').trim()
  const emitente = String(req.body.emitente || '').trim()
  const emissao = req.body.emissao
  const pecas = Number(req.body.pecas)
  const peso = Number(req.body.peso)
  const valor = Number(req.body.valor)
  const justificativa = String(req.body.justificativa || '').trim()

  if (!numero) {
    return res.status(400).json({ erro: 'Informe o número da nota' })
  }
  if (!emitente) {
    return res.status(400).json({ erro: 'Informe o emitente' })
  }
  if (!dataValida(emissao)) {
    return res.status(400).json({ erro: 'Data de emissão inválida' })
  }
  if (!Number.isInteger(pecas) || pecas <= 0) {
    return res.status(400).json({ erro: 'Informe a quantidade de peças' })
  }
  if (!peso || peso <= 0) {
    return res.status(400).json({ erro: 'Informe o peso da nota' })
  }
  if (!valor || valor <= 0) {
    return res.status(400).json({ erro: 'Informe o valor da nota' })
  }

  const recebido = pesoRecebido(lote.id)
  const comparativo = compararNota({ pecas, peso, valor }, recebido.quantidade, recebido.peso)
  if (comparativo.precisaJustificativa && !justificativa) {
    return res.status(400).json({ erro: 'A diferença de peso passou de 0,5%: escreva a justificativa' })
  }

  db.prepare(`
    INSERT INTO notas (lote_id, numero, emitente, emissao, pecas, peso, valor, justificativa, criada_em)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (lote_id) DO UPDATE SET
      numero = excluded.numero,
      emitente = excluded.emitente,
      emissao = excluded.emissao,
      pecas = excluded.pecas,
      peso = excluded.peso,
      valor = excluded.valor,
      justificativa = excluded.justificativa
  `).run(lote.id, numero, emitente, emissao, pecas, peso, valor, justificativa || null, new Date().toISOString())

  res.json(conferenciaDoLote(lote.id))
})

module.exports = { rotas, conferenciaDoLote }
