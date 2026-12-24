import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { SignJWT } from "jose";

// Configuração exclusiva deste processo:
// os testes não consultam serviços externos.
const chave = Buffer.alloc(32, 9);

process.env.INTERNAL_AUTH_SECRET = chave.toString("base64");
process.env.ADMIN_EMAILS = "admin@example.invalid";
process.env.DATABASE_URL = "postgresql://teste:teste@127.0.0.1:1/moveo_test";
process.env.SUPABASE_URL = "https://storage.example.invalid";
process.env.SUPABASE_SERVICE_ROLE_KEY = "chave-sintetica";

const { default: router } = await import("../src/routes/veiculos/index.ts");

const { exigirAdmin } = await import("../src/middlewares/exigirAdmin.ts");

const { receberUmaImagem } = await import("../src/middlewares/uploadImagens.ts");

const contratos = [
    ["get", "/", false],
    ["post", "/operacoes", true],
    ["get", "/operacoes/:operacaoId", true],
    ["post", "/", true],
    ["post", "/upload-imagens", true],
    ["get", "/vendas/ultimos-45-dias", true],
    ["get", "/:id", false],
    ["patch", "/:id", true],
    ["patch", "/:id/vendido", true],
];

test("preserva os nove endpoints, ordem, autorização e sequência do upload", () => {
    const rotas = router.stack.map((layer) => layer.route);

    assert.deepEqual(
        rotas.map((rota) => [
            Object.keys(rota.methods)[0],
            rota.path,
            rota.stack[0].handle === exigirAdmin,
        ]),

        contratos
    );

    const upload = rotas.find((rota) => rota.path === "/upload-imagens");

    assert.equal(upload.stack.length, 4);

    assert.equal(upload.stack[0].handle, exigirAdmin);

    assert.equal(upload.stack[2].handle, receberUmaImagem);

    assert.ok(upload.stack.every(({ handle }) => typeof handle === "function"));
});

test("despacho HTTP preserva acesso público e bloqueia operações administrativas sem credenciais", async (t) => {
    const app = express();

    app.use(express.json());

    app.use("/veiculos", router);

    const server = await new Promise((resolve) => {
        const inst = app.listen(0, "127.0.0.1", () => resolve(inst));
    });

    t.after(
        () =>
            new Promise((resolve, reject) => {
                server.close((erro) => (erro ? reject(erro) : resolve()));

                server.closeAllConnections();
            })
    );

    const base = `http://127.0.0.1:${server.address().port}/veiculos`;

    const token = await new SignJWT({
        email: "admin@example.invalid",
    })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject("admin-sintetico")
        .setIssuer("moveo-motors-nextjs")
        .setAudience("moveo-motors-express")
        .setExpirationTime("10m")
        .sign(chave);

    for (const [metodo, path, protegido] of contratos) {
        if (!protegido) continue;

        const resposta = await fetch(
            base + path.replace(":operacaoId", "invalido").replace(":id", "1"),

            {
                method: metodo.toUpperCase(),
            }
        );

        assert.equal(resposta.status, 401, `${metodo} ${path}`);

        assert.equal((await resposta.json()).ok, false);
    }

    const detalhe = await fetch(base + "/invalido");

    assert.equal(detalhe.status, 400);

    assert.deepEqual(
        await detalhe.json(),

        {
            ok: false,
            erro: "ID inválido.",
        }
    );

    // O administrador autorizado chega à validação
    // do corpo, sem tocar em banco.
    const operacao = await fetch(
        base + "/operacoes",

        {
            method: "POST",

            headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
            },

            body: "{}",
        }
    );

    assert.equal(operacao.status, 400);

    assert.deepEqual(
        await operacao.json(),

        {
            ok: false,
            erro: "Operação inválida.",
        }
    );
});
