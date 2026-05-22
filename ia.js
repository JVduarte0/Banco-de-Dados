require('dotenv').config();

const axios = require('axios');

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;

async function analisarTexto(pergunta, resposta) {
  try {
    const prompt = `
Você é uma IA avaliadora.

Analise a PERGUNTA e a RESPOSTA abaixo.

Retorne:
- nota de 0 a 10
- clareza
- objetividade
- coerência
- resumo curto

PERGUNTA:
${pergunta}

RESPOSTA:
${resposta}
`;

    const response = await axios.post(
      'https://api.openai.com/v1/chat/completions',
      {
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
        temperature: 0.3,
      },
      {
        headers: {
          Authorization: `Bearer ${OPENAI_API_KEY}`,
          'Content-Type': 'application/json',
        },
      }
    );

    return response.data.choices[0].message.content;
  } catch (err) {
    console.error(err.response?.data || err.message);

    return {
      erro: 'Erro ao processar IA',
    };
  }
}

module.exports = { analisarTexto };