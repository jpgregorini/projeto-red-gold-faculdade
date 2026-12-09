const Anthropic = require('@anthropic-ai/sdk')

const PROMPT = `Este PDF é a nota fiscal (DANFE) de compra de gado/carne bovina em quartos.
Extraia os dados da nota:

- numero: só o número da nota, sem a série.
- emitente: razão social de quem vendeu (o emitente), não o destinatário.
- emissao: data de emissão no formato AAAA-MM-DD.
- pecas: quantidade total de peças (quartos) somando os produtos da nota.
- peso: peso líquido total em kg, somando os produtos.
- valor: valor total da nota.
- Números com ponto decimal, sem separador de milhar e sem R$.
- Se não conseguir ler um campo, use null. Não chute.`

const FORMATO = {
  type: 'object',
  properties: {
    numero: { type: ['string', 'null'] },
    emitente: { type: ['string', 'null'] },
    emissao: { type: ['string', 'null'] },
    pecas: { type: ['integer', 'null'] },
    peso: { type: ['number', 'null'] },
    valor: { type: ['number', 'null'] }
  },
  required: ['numero', 'emitente', 'emissao', 'pecas', 'peso', 'valor'],
  additionalProperties: false
}

let cliente = null

function iaConfigurada() {
  return Boolean(process.env.ANTHROPIC_API_KEY)
}

async function lerNotaComIa(pdfBase64) {
  if (!cliente) {
    cliente = new Anthropic({ timeout: 60000, maxRetries: 1 })
  }

  const resposta = await cliente.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 4000,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: FORMATO } },
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    messages: [
      {
        role: 'user',
        content: [
          { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: pdfBase64 } },
          { type: 'text', text: PROMPT }
        ]
      }
    ]
  })

  if (resposta.stop_reason === 'refusal') {
    throw new Error('A IA recusou ler o PDF')
  }
  const texto = resposta.content.find((bloco) => bloco.type === 'text')
  if (!texto) {
    throw new Error('A IA não devolveu os dados (' + resposta.stop_reason + ')')
  }
  return JSON.parse(texto.text)
}

module.exports = { lerNotaComIa, iaConfigurada }
