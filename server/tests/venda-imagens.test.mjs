import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const source = readFileSync(new URL("../src/routes/rotas.ts", import.meta.url), "utf8");
const helpers = source.slice(source.indexOf("function extrairCaminhoStorageDaUrl"), source.indexOf("async function removerImagensOrfas")) +
    source.slice(source.indexOf("function urlImagemNovaPermitida"), source.indexOf("async function tentarLimparUploadsOrfaos"));
const route = source.slice(source.indexOf('router.patch("/:id/vendido"'), source.indexOf("export default router"));
const code = ts.transpile(helpers + route, { target: ts.ScriptTarget.ES2022 });
const base = "https://storage.example.invalid/storage/v1/object/public/Imagens/veiculos/";
const url = `${base}11111111-1111-4111-8111-111111111111.webp`;

async function executar({ imagens = [url], referencias = [], erroBanco = false, erroStorage = "", inexistente = false, erroConsulta = false, retorno } = {}) {
    let handler, removidos = [], banco = false;
    const auditorias = [];
    const supabase = { storage: { from: () => ({
        getPublicUrl: () => ({ data: { publicUrl: base } }),
        remove: async (paths) => {
            removidos = Array.from(paths);
            if (erroStorage === "lancado") throw new Error("token-sintetico");
            return { error: erroStorage === "retornado" ? new Error("token-sintetico") : null,
                data: retorno ?? (erroStorage === "incompleto" ? [] : paths.map((name) => ({ name, bucket_id: "Imagens" }))) };
        },
    }) } };
    const prisma = {
        veiculo: { findUnique: async () => inexistente ? null : { id: 7, imagens: imagens.map((item) => ({ url: item })) } },
        imagemVeiculo: { findMany: async () => { if (erroConsulta) throw new Error("consulta"); return referencias.map((item) => ({ url: item })); } },
        $transaction: async (fn) => { if (erroBanco) throw new Error("banco"); await fn({ veiculo: { delete: async () => {} } }); banco = true; },
    };
    vm.runInNewContext(code, {
        URL, router: { patch: (_path, _auth, cb) => { handler = cb; } }, exigirAdmin() {}, prisma, supabase,
        incrementarVendaDoDia: async () => {}, registrarAuditoria: async ({ resultado }) => { auditorias.push(resultado); },
        AcaoAuditoria: { VEICULO_VENDIDO: "VENDA" }, ResultadoAuditoria: { SUCESSO: "SUCESSO", FALHA: "FALHA" },
        capturarErro() {}, logError() {}, logInfo() {},
    });
    const res = { locals: { usuario: { id: "sintetico" } }, statusCode: 200,
        status(value) { this.statusCode = value; return this; }, json(body) { this.body = body; return this; } };
    await handler({ params: { id: "7" } }, res);
    return { res, removidos, auditorias, banco };
}

test("venda e limpeza são concluídas quando bucket e caminhos coincidem exatamente", async () => {
    const r = await executar();
    assert.equal(r.res.statusCode, 200); assert.equal(r.res.body.limpezaImagens, "concluida");
    assert.equal(r.removidos.length, 1); assert.deepEqual(r.auditorias, ["SUCESSO"]);
});

test("confirma caminhos exatos quando bucket_id não é retornado", async () => {
    const r = await executar({ retorno: [{ name: "veiculos/11111111-1111-4111-8111-111111111111.webp" }] });
    assert.equal(r.res.statusCode, 200);
    assert.equal(r.res.body.limpezaImagens, "concluida");
    assert.equal(r.res.body.aviso, undefined);
});

test("retornos vazios, parciais, divergentes e nomes relativos permanecem inconclusivos", async () => {
    const outro = `${base}22222222-2222-4222-8222-222222222222.webp`;
    for (const retorno of [[], [{ name: "11111111-1111-4111-8111-111111111111.webp", bucket_id: "Imagens" }],
        [{ name: "veiculos/outro.webp", bucket_id: "Imagens" }, { name: "veiculos/divergente.webp", bucket_id: "Imagens" }],
        [{ name: "veiculos/11111111-1111-4111-8111-111111111111.webp", bucket_id: null }, { name: "veiculos/22222222-2222-4222-8222-222222222222.webp" }],
        [{ name: "veiculos/11111111-1111-4111-8111-111111111111.webp", bucket_id: "Outro" }, { name: "veiculos/22222222-2222-4222-8222-222222222222.webp", bucket_id: "Imagens" }],
        [{ name: "veiculos/11111111-1111-4111-8111-111111111111.webp", bucket_id: "Imagens" }, { name: "veiculos/11111111-1111-4111-8111-111111111111.webp", bucket_id: "Imagens" }]]) {
        const r = await executar({ imagens: [url, outro], retorno });
        assert.equal(r.res.statusCode, 200); assert.equal(r.res.body.limpezaImagens, "pendente");
        assert.equal(r.removidos.length, 2); assert.deepEqual(r.auditorias, ["SUCESSO"]);
    }
});

test("deduplica caminhos de URLs diferentes e de referências repetidas", async () => {
    const alias = url.replace("storage.example.invalid", "STORAGE.EXAMPLE.INVALID:443");
    const r = await executar({ imagens: [url, url, alias] });
    assert.equal(r.removidos.length, 1);
    assert.equal(r.res.body.limpezaImagens, "concluida");
    const usado = await executar({ imagens: [url, alias], referencias: [alias] });
    assert.equal(usado.removidos.length, 0); assert.equal(usado.res.body.limpezaImagens, "nao_necessaria");
});

for (const erroStorage of ["retornado", "lancado", "incompleto"]) {
    test(`falha de Storage ${erroStorage} mantém venda e não expõe detalhes`, async () => {
        const r = await executar({ erroStorage });
        assert.equal(r.banco, true); assert.equal(r.res.statusCode, 200);
        assert.equal(r.res.body.limpezaImagens, "pendente"); assert.ok(r.res.body.aviso);
        assert.deepEqual(r.auditorias, ["SUCESSO"]);
        assert.doesNotMatch(JSON.stringify(r.res.body), /token-sintetico|storage\.example|veiculos\//);
    });
}

test("falha transacional ou veículo inexistente não iniciam limpeza", async () => {
    const falha = await executar({ erroBanco: true });
    assert.equal(falha.res.statusCode, 500); assert.equal(falha.banco, false); assert.equal(falha.removidos.length, 0);
    assert.deepEqual(falha.auditorias, ["FALHA"]);
    const ausente = await executar({ inexistente: true });
    assert.equal(ausente.res.statusCode, 404); assert.equal(ausente.removidos.length, 0);
});

test("URLs incertas, externas e ausência de imagens são tratadas separadamente", async () => {
    for (const imagem of ["inválida", `${base}arquivo-desconhecido.webp`, `${url}?token=sintetico`]) {
        const r = await executar({ imagens: [imagem] });
        assert.equal(r.res.body.limpezaImagens, "pendente"); assert.equal(r.removidos.length, 0);
    }
    for (const imagens of [[], ["https://externo.example.invalid/foto.webp"]]) {
        const r = await executar({ imagens });
        assert.equal(r.res.body.limpezaImagens, "nao_necessaria"); assert.equal(r.removidos.length, 0);
    }
});

test("preserva referências restantes e erros na verificação não provocam exclusão", async () => {
    const usado = await executar({ referencias: [url] });
    assert.equal(usado.removidos.length, 0); assert.equal(usado.res.body.limpezaImagens, "nao_necessaria");
    for (const options of [{ erroConsulta: true }, { referencias: [`${base}incerta.webp`] }]) {
        const r = await executar(options);
        assert.equal(r.res.body.limpezaImagens, "pendente"); assert.equal(r.removidos.length, 0);
        assert.deepEqual(r.auditorias, ["SUCESSO"]);
    }
});

test("interface remove veículo e mantém aviso visível após limpeza pendente", async () => {
    const src = readFileSync(new URL("../../client/src/app/admin/disponiveis/page.tsx", import.meta.url), "utf8");
    const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
    const state = [[{ id: 7 }], false, "", ""];
    let index = 0;
    let limpeza = "pendente";
    const jsx = (type, props) => ({ type, props: props ?? {} });
    const mods = {
        "react/jsx-runtime": { jsx, jsxs: jsx }, "next/link": { __esModule: true, default: "link" },
        "next/navigation": { useRouter: () => ({ push() {} }) },
        react: { useState: () => { const i = index++; return [state[i], (v) => { state[i] = typeof v === "function" ? v(state[i]) : v; }]; }, useEffect() {} },
        "lucide-react": { ArrowLeft: "icon" }, "../../../components/admin/disponiveis/Acoes": { __esModule: true, default: "acoes" },
        "../../../lib/adminFetch": { adminFetch: async () => ({ ok: true, status: 200, json: async () => ({ limpezaImagens: limpeza }) }) },
        "../../../lib/logger": { logError() {} }, "../../../lib/env.client": { getPublicApiUrl: () => "https://example.invalid" },
    };
    const module = { exports: {} };
    vm.runInNewContext(js, { module, exports: module.exports, require: (name) => mods[name] });
    const render = () => { index = 0; return module.exports.default(); };
    const find = (tree, predicate) => {
        if (!tree || typeof tree !== "object") return null;
        if (predicate(tree)) return tree;
        for (const child of [tree.props?.children].flat(Infinity)) { const result = find(child, predicate); if (result) return result; }
        return null;
    };
    const action = find(render(), (node) => node.type === "acoes");
    assert.equal(await action.props.marcarComoVendido(7), true);
    assert.equal(state[0].length, 0);
    const alert = find(render(), (node) => node.props?.role === "status");
    assert.match(alert.props.children, /Venda concluída.*verificação/);
    for (const status of ["concluida", "nao_necessaria"]) {
        limpeza = status;
        state[0] = [{ id: 8 }];
        const proxima = find(render(), (node) => node.type === "acoes");
        assert.equal(await proxima.props.marcarComoVendido(8), true);
        assert.equal(find(render(), (node) => node.props?.role === "status"), null);
    }
});
