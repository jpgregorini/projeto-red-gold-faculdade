const express = require('express')
const path = require('path')
const rotasLotes = require('./rotas/lotes')
const rotasProdutos = require('./rotas/produtos')
const rotasProducao = require('./rotas/producao')
const rotasSaidas = require('./rotas/saidas')
const rotasSaldo = require('./rotas/saldo')
const rotasNotas = require('./rotas/notas').rotas

const app = express()
const porta = process.env.PORT || 3000

// O PDF da nota vai em base64 no corpo, por isso essa rota aceita um corpo maior
app.use('/api/lotes/:id/nota/ler', express.json({ limit: '15mb' }))
app.use(express.json())
app.use(express.static(path.join(__dirname, 'public')))

app.use('/api', rotasLotes)
app.use('/api', rotasProdutos)
app.use('/api', rotasProducao)
app.use('/api', rotasSaidas)
app.use('/api', rotasSaldo)
app.use('/api', rotasNotas)

app.use('/api', (req, res) => {
  res.status(404).json({ erro: 'Rota não encontrada' })
})

app.listen(porta, () => {
  console.log('Servidor rodando em http://localhost:' + porta)
})
