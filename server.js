require('dotenv').config();

const http = require('http');
const { ObjectId } = require('mongodb');

const { getDb, closeDb } = require('./db');
const { analisarTexto } = require('./ia');

const PORT = process.env.PORT || 3000;

const COLLECTION = 'usuarios';

// ==========================
// ENVIAR JSON
// ==========================
function sendJson(res, status, payload) {

  const body = JSON.stringify(payload);

  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });

  res.end(body);
}

// ==========================
// LER BODY
// ==========================
function readBody(req) {

  return new Promise((resolve, reject) => {

    const chunks = [];

    req.on('data', (chunk) => {
      chunks.push(chunk);
    });

    req.on('end', () => {

      if (chunks.length === 0) {
        return resolve({});
      }

      try {

        const data = JSON.parse(
          Buffer.concat(chunks).toString('utf-8')
        );

        resolve(data);

      } catch (err) {

        reject(
          new Error('JSON inválido')
        );
      }
    });

    req.on('error', reject);
  });
}

// ==========================
// ROTAS
// ==========================
async function handler(req, res) {

  const { method, url } = req;

  const [path] = url.split('?');

  // ==========================
  // HOME
  // ==========================
  if (method === 'GET' && path === '/') {

    return sendJson(res, 200, {
      status: 'ok',
      mensagem: 'API Node + MongoDB + Gemini',
      rotas: [
        'GET /usuarios',
        'GET /usuarios/:id',
        'POST /usuarios',
        'DELETE /usuarios/:id',
        'GET /usuarios-ia'
      ],
    });
  }

  // ==========================
  // LISTAR TODOS
  // ==========================
  if (method === 'GET' && path === '/usuarios') {

    const db = await getDb();

    const docs = await db
      .collection(COLLECTION)
      .find({})
      .toArray();

    return sendJson(res, 200, {
      total: docs.length,
      dados: docs,
    });
  }

  // ==========================
  // IA PROCESSANDO DADOS
  // ==========================
  if (method === 'GET' && path === '/usuarios-ia') {

    const db = await getDb();

    const docs = await db
      .collection(COLLECTION)
      .find({})
      .toArray();

    const resultados = [];

    for (const doc of docs) {

      const analise = await analisarTexto(
        doc.pergunta || 'Sem pergunta',
        doc.resposta || 'Sem resposta'
      );

      resultados.push({
        usuario: doc.nome,
        email: doc.email,
        pergunta: doc.pergunta,
        resposta: doc.resposta,
        analise,
      });
    }

    return sendJson(res, 200, {
      total: resultados.length,
      resultados,
    });
  }

  // ==========================
  // BUSCAR POR ID
  // ==========================
  const matchById =
    path.match(/^\/usuarios\/([a-fA-F0-9]{24})$/);

  if (method === 'GET' && matchById) {

    const db = await getDb();

    const doc = await db
      .collection(COLLECTION)
      .findOne({
        _id: new ObjectId(matchById[1]),
      });

    if (!doc) {

      return sendJson(res, 404, {
        erro: 'Usuário não encontrado',
      });
    }

    return sendJson(res, 200, doc);
  }

  // ==========================
  // CRIAR USUÁRIO
  // ==========================
  if (method === 'POST' && path === '/usuarios') {

    const body = await readBody(req);

    if (
      !body.nome ||
      !body.email
    ) {

      return sendJson(res, 400, {
        erro: 'Campos nome e email são obrigatórios',
      });
    }

    const db = await getDb();

    const result = await db
      .collection(COLLECTION)
      .insertOne(body);

    return sendJson(res, 201, {
      _id: result.insertedId,
      ...body,
    });
  }

  // ==========================
  // DELETAR
  // ==========================
  if (method === 'DELETE' && matchById) {

    const db = await getDb();

    const result = await db
      .collection(COLLECTION)
      .deleteOne({
        _id: new ObjectId(matchById[1]),
      });

    if (result.deletedCount === 0) {

      return sendJson(res, 404, {
        erro: 'Usuário não encontrado',
      });
    }

    return sendJson(res, 200, {
      removido: true,
    });
  }

  // ==========================
  // ROTA NÃO ENCONTRADA
  // ==========================
  return sendJson(res, 404, {
    erro: 'Rota não encontrada',
    method,
    path,
  });
}

// ==========================
// SERVIDOR
// ==========================
const server = http.createServer(
  async (req, res) => {

    try {

      await handler(req, res);

    } catch (err) {

      console.error(err);

      sendJson(res, 500, {
        erro: 'Erro interno',
        detalhe: err.message,
      });
    }
  }
);

// ==========================
// START
// ==========================
server.listen(PORT, () => {

  console.log(
    `Servidor rodando em http://localhost:${PORT}`
  );
});

// ==========================
// ENCERRAR SERVIDOR
// ==========================
async function shutdown(signal) {

  console.log(
    `Recebido ${signal}, encerrando servidor...`
  );

  server.close(async () => {

    await closeDb();

    process.exit(0);
  });
}

process.on(
  'SIGINT',
  () => shutdown('SIGINT')
);

process.on(
  'SIGTERM',
  () => shutdown('SIGTERM')
);