import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { rateLimit } from "express-rate-limit";
import { SignJWT } from "jose";

// Credenciais sintéticas exclusivas do processo de testes.
const chave = Buffer.alloc(32, 7);

process.env.INTERNAL_AUTH_SECRET = chave.toString("base64");
process.env.ADMIN_EMAILS = "a@example.invalid,b@example.invalid";

const { identificarAdmin, exigirAdmin } = await import("../src/middlewares/exigirAdmin.ts");

const { criarLimiteGeral, criarLimiteUpload } =
    await import("../src/middlewares/limitesRequisicao.ts");

function token(id, email, segredo = chave) {
    return new SignJWT({ email })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(id)
        .setIssuer("moveo-motors-nextjs")
        .setAudience("moveo-motors-express")
        .setExpirationTime("10m")
        .sign(segredo);
}

const adminA = await token("a", "a@example.invalid");
const adminB = await token("b", "b@example.invalid");
const naoAdmin = await token("c", "c@example.invalid");

const falsificado = await token("a", "a@example.invalid", Buffer.alloc(32, 8));

async function ambiente(t, antigo = false) {
    const app = express();

    const bloqueios = {
        geral: 0,
        upload: 0,
    };

    const processados = {
        upload: 0,
    };

    if (antigo) {
        app.use(
            rateLimit({
                windowMs: 900000,
                limit: 100,
                legacyHeaders: false,
            })
        );
    } else {
        app.use(identificarAdmin);

        app.use(criarLimiteGeral(() => bloqueios.geral++));
    }

    const upload = antigo
        ? rateLimit({
              windowMs: 900000,
              limit: 60,
              keyGenerator: (_req, res) => res.locals.usuario.id,
              legacyHeaders: false,
          })
        : criarLimiteUpload(() => bloqueios.upload++);

    app.get("/veiculos", (_req, res) => res.sendStatus(200));

    app.post("/veiculos/operacoes", exigirAdmin, (_req, res) => res.sendStatus(200));

    app.post("/veiculos/upload-imagens", exigirAdmin, upload, (_req, res) => {
        processados.upload++;
        res.sendStatus(200);
    });

    app.post("/veiculos", exigirAdmin, (_req, res) => res.sendStatus(201));

    app.patch("/veiculos/1", exigirAdmin, (_req, res) => res.sendStatus(200));

    const server = await new Promise((resolve) => {
        const instance = app.listen(0, "127.0.0.1", () => resolve(instance));
    });

    t.after(
        () =>
            new Promise((resolve, reject) => {
                server.close((erro) => (erro ? reject(erro) : resolve()));

                server.closeAllConnections();
            })
    );

    async function chamada(method, path, credencial) {
        const response = await fetch(`http://127.0.0.1:${server.address().port}${path}`, {
            method,
            headers: credencial
                ? {
                      Authorization: `Bearer ${credencial}`,
                  }
                : {},
        });

        const texto = await response.text();

        return {
            status: response.status,
            headers: response.headers,
            texto,
        };
    }

    async function lote(credencial, tipo = "cadastro") {
        const resultados = [];

        resultados.push(await chamada("POST", "/veiculos/operacoes", credencial));

        for (let i = 0; i < 20; i++) {
            resultados.push(await chamada("POST", "/veiculos/upload-imagens", credencial));
        }

        resultados.push(
            await chamada(
                tipo === "cadastro" ? "POST" : "PATCH",
                tipo === "cadastro" ? "/veiculos" : "/veiculos/1",
                credencial
            )
        );

        return resultados;
    }

    return {
        chamada,
        lote,
        bloqueios,
        processados,
    };
}

test("baseline: três lotes de 20 fotos esgotam a cota de uploads anterior", async (t) => {
    const { lote, chamada } = await ambiente(t, true);

    for (let i = 0; i < 3; i++) {
        const respostas = await lote(adminA);

        assert.ok(respostas.every(({ status }) => status < 300));
    }

    const bloqueada = await chamada("POST", "/veiculos/upload-imagens", adminA);

    assert.equal(bloqueada.status, 429);
});

test("cotas administrativas não são consumidas pelo tráfego público do mesmo IP", async (t) => {
    const { chamada, bloqueios } = await ambiente(t);

    for (let i = 0; i < 100; i++) {
        assert.equal((await chamada("GET", "/veiculos")).status, 200);
    }

    const bloqueada = await chamada("GET", "/veiculos");

    assert.equal(bloqueada.status, 429);

    assert.ok(Number(bloqueada.headers.get("Retry-After")) > 0);

    assert.equal(bloqueios.geral, 1);

    assert.equal((await chamada("POST", "/veiculos/operacoes", adminA)).status, 200);

    assert.equal((await chamada("POST", "/veiculos/operacoes", adminB)).status, 200);

    assert.equal((await chamada("POST", "/veiculos/operacoes", falsificado)).status, 429);
});

test("cinco cadastros/edições com 20 fotos e 20 reenvios cabem na cota; abuso e outros usuários ficam separados", async (t) => {
    const { lote, chamada, bloqueios, processados } = await ambiente(t);

    for (let i = 0; i < 5; i++) {
        const respostas = await lote(adminA, i % 2 === 0 ? "cadastro" : "edicao");

        assert.ok(respostas.every(({ status }) => status < 300));
    }

    for (let i = 0; i < 20; i++) {
        assert.equal((await chamada("POST", "/veiculos/upload-imagens", adminA)).status, 200);
    }

    assert.equal(processados.upload, 120);

    const bloqueada = await chamada("POST", "/veiculos/upload-imagens", adminA);

    assert.equal(bloqueada.status, 429);

    assert.match(bloqueada.texto, /Limite de uploads atingido/);

    assert.ok(Number(bloqueada.headers.get("Retry-After")) > 0);

    assert.equal(processados.upload, 120);
    assert.equal(bloqueios.upload, 1);

    // Esgotar uploads não impede confirmar
    // um cadastro já preparado.
    assert.equal((await chamada("POST", "/veiculos", adminA)).status, 201);

    assert.equal((await chamada("POST", "/veiculos/upload-imagens", adminB)).status, 200);

    assert.equal((await chamada("GET", "/veiculos")).status, 200);
});

test("limite administrativo geral permanece ativo por administrador", async (t) => {
    const { chamada, bloqueios } = await ambiente(t);

    for (let i = 0; i < 240; i++) {
        assert.equal((await chamada("POST", "/veiculos/operacoes", adminA)).status, 200);
    }

    assert.equal((await chamada("POST", "/veiculos/operacoes", adminA)).status, 429);

    assert.equal(bloqueios.geral, 1);

    assert.equal((await chamada("POST", "/veiculos/operacoes", adminB)).status, 200);
});

test("credencial ausente, inválida ou sem permissão não libera upload nem cota administrativa", async (t) => {
    const { chamada, processados } = await ambiente(t);

    assert.equal((await chamada("POST", "/veiculos/upload-imagens")).status, 401);

    assert.equal((await chamada("POST", "/veiculos/upload-imagens", falsificado)).status, 401);

    assert.equal((await chamada("POST", "/veiculos/upload-imagens", naoAdmin)).status, 403);

    assert.equal(processados.upload, 0);

    assert.equal((await chamada("POST", "/veiculos/upload-imagens", adminA)).status, 200);
});
