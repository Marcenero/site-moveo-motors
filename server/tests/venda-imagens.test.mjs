import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

import { classificarImagem, confirmarRemocoes } from "../src/services/caminhosImagens.ts";

import {
    ErroOperacaoVeiculo,
    registrarImagensDesvinculadas,
} from "../src/services/operacoesVeiculo.ts";

import { removerObjetoConfirmado } from "../src/services/reconciliarImagens.ts";

const require = createRequire(import.meta.url);
const ts = require("typescript");

const source = readFileSync(new URL("../src/routes/veiculos/vendas.ts", import.meta.url), "utf8");

const code = ts.transpileModule(source, {
    compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
    },
}).outputText;

const storageBase = "https://storage.example.invalid";

const caminho = "veiculos/v2/11111111-1111-4111-8111-111111111111.webp";

const outro = "veiculos/v2/22222222-2222-4222-8222-222222222222.webp";

const url = `${storageBase}/storage/v1/object/public/Imagens/${caminho}`;

const objetoImagemId = "11111111-1111-4111-8111-111111111111";

async function executar({
    imagens = [{ url, objetoImagemId }],

    referenciado = false,
    erroBanco = false,
    inexistente = false,
} = {}) {
    let handler;
    let banco = false;

    const candidatos = [];
    const incrementos = [];
    const auditorias = [];

    const prisma = {
        $transaction: async (fn) => {
            if (erroBanco) {
                throw new Error("banco");
            }

            const valor = await fn({
                $queryRaw: async () => [],

                veiculo: {
                    findUnique: async () => (inexistente ? null : { imagens }),

                    delete: async () => {},
                },

                vendaDia: {
                    upsert: async (entrada) => incrementos.push(entrada),
                },

                objetoImagem: {
                    updateMany: async ({ where, data }) => {
                        assert.deepEqual(where.imagens, { none: {} });

                        if (referenciado) {
                            return {
                                count: 0,
                            };
                        }

                        candidatos.push({
                            id: where.id,
                            estado: data.estado,
                        });

                        return {
                            count: 1,
                        };
                    },
                },
            });

            banco = true;

            return valor;
        },
    };

    const auth = () => {};

    const module = {
        exports: {},
    };

    const deps = {
        "../../generated/prisma/enums.js": {
            AcaoAuditoria: {
                VEICULO_VENDIDO: "VENDA",
            },

            ResultadoAuditoria: {
                SUCESSO: "SUCESSO",
                FALHA: "FALHA",
            },
        },

        "../../middlewares/exigirAdmin.js": {
            exigirAdmin: auth,
        },

        "../../services/prisma.js": {
            prisma,
        },

        "../../services/audit.js": {
            registrarAuditoria: async ({ resultado }) => {
                auditorias.push(resultado);
            },
        },

        "../../services/storageImagens.js": {
            storageBase,
        },

        "../../services/operacoesVeiculo.js": {
            registrarImagensDesvinculadas,
            ErroOperacaoVeiculo,
            bloquearVeiculo: async () => {},
        },

        "../../services/monitoring.js": {
            capturarErro() {},
        },

        "../../services/logger.js": {
            logError() {},
            logInfo() {},
        },

        "./auxiliares.js": {
            responderErroOperacao: (res, erro) =>
                res.status(erro.status).json({
                    ok: false,
                    erro: erro.message,
                }),
        },
    };

    vm.runInNewContext(code, {
        module,

        exports: module.exports,

        require: (nome) => {
            if (!Object.hasOwn(deps, nome)) {
                throw new Error(`Dependência não simulada: ${nome}`);
            }

            return deps[nome];
        },
    });

    module.exports.registrarVenda({
        patch(path, middleware, cb) {
            assert.equal(path, "/:id/vendido");

            assert.equal(middleware, auth);

            handler = cb;
        },
    });

    const res = {
        locals: {
            usuario: {
                id: "sintetico",
            },
        },

        statusCode: 200,

        status(value) {
            this.statusCode = value;

            return this;
        },

        json(body) {
            this.body = body;

            return this;
        },
    };

    await handler(
        {
            params: {
                id: "7",
            },
        },

        res
    );

    return {
        res,
        candidatos,
        auditorias,
        banco,
        incrementos,
    };
}

test("venda registra a limpeza na transação e a confirmação do Storage exige bucket e caminho exatos", async () => {
    const r = await executar();

    assert.equal(r.banco, true);

    assert.equal(r.res.statusCode, 200);

    assert.equal(r.res.body.limpezaImagens, "pendente");

    assert.deepEqual(
        r.candidatos,

        [
            {
                id: objetoImagemId,
                estado: "DESCARTADO",
            },
        ]
    );

    assert.deepEqual(r.auditorias, ["SUCESSO"]);

    assert.equal(r.incrementos.length, 1);

    assert.equal(r.incrementos[0].update.quantidade.increment, 1);

    assert.equal(
        confirmarRemocoes(
            [
                {
                    name: caminho,
                    bucket_id: "Imagens",
                },
            ],
            [caminho]
        ),
        true
    );
});

test("confirma caminhos exatos quando bucket_id não é retornado", () => {
    assert.equal(confirmarRemocoes([{ name: caminho }], [caminho]), true);
});

test("retornos vazios, parciais, divergentes e nomes relativos permanecem inconclusivos", () => {
    for (const retorno of [
        [],
        [{ name: caminho.slice(12) }],
        [{ name: caminho }],
        [{ name: caminho, bucket_id: null }, { name: outro }],
        [{ name: caminho, bucket_id: "Outro" }, { name: outro }],
        [{ name: caminho }, { name: caminho }],
    ])
        assert.equal(confirmarRemocoes(retorno, [caminho, outro]), false);
    assert.equal(confirmarRemocoes([{ name: caminho.slice(12) }], [caminho]), false);
});

test("deduplica caminhos de URLs alternativas pelo ID persistente e preserva referências restantes", async () => {
    const alias = url.replace("storage.example.invalid", "STORAGE.EXAMPLE.INVALID:443");
    assert.deepEqual(classificarImagem(alias, storageBase), { tipo: "gerenciada", caminho });
    const imagens = [url, alias, url].map((valor) => ({ url: valor, objetoImagemId }));
    assert.equal((await executar({ imagens })).candidatos.length, 1);
    assert.equal((await executar({ imagens, referenciado: true })).candidatos.length, 0);
});

for (const erroStorage of ["retornado", "lancado", "incompleto"]) {
    test(`falha de Storage ${erroStorage} deixa remoção inconclusiva e preserva a venda`, async () => {
        const armazenamento = {
            async remove() {
                if (erroStorage === "lancado") throw new Error("token-sintetico");
                return {
                    error: erroStorage === "retornado" ? new Error("token-sintetico") : null,
                    data: [],
                };
            },
            exists: async () => ({ data: true, error: null }),
        };
        const venda = await executar();
        assert.equal(await removerObjetoConfirmado(armazenamento, caminho), false);
        assert.equal(venda.banco, true);
        assert.deepEqual(venda.auditorias, ["SUCESSO"]);
        assert.doesNotMatch(
            JSON.stringify(venda.res.body),
            /token-sintetico|storage\.example|veiculos\//
        );
    });
}

test("falha transacional ou veículo inexistente não iniciam limpeza", async () => {
    const falha = await executar({ erroBanco: true });
    assert.equal(falha.res.statusCode, 500);
    assert.equal(falha.banco, false);
    assert.equal(falha.candidatos.length, 0);
    assert.deepEqual(falha.auditorias, ["FALHA"]);
    const ausente = await executar({ inexistente: true });
    assert.equal(ausente.res.statusCode, 404);
    assert.equal(ausente.candidatos.length, 0);
});

test("URLs incertas, externas e ausência de imagens são tratadas separadamente", async () => {
    for (const imagem of ["inválida", `${url}?token=sintetico`, url.replace("/v2/", "/")]) {
        const r = await executar({ imagens: [{ url: imagem, objetoImagemId: null }] });
        assert.equal(r.res.body.limpezaImagens, "pendente");
        assert.equal(r.candidatos.length, 0);
    }
    for (const imagens of [
        [],
        [{ url: "https://externo.example.invalid/foto.webp", objetoImagemId: null }],
    ]) {
        const r = await executar({ imagens });
        assert.equal(r.res.body.limpezaImagens, "nao_necessaria");
    }
});

test("preserva referências restantes e erros na verificação não confirmam exclusão", async () => {
    const r = await executar({ referenciado: true });
    assert.equal(r.candidatos.length, 0);
    assert.equal(r.res.body.limpezaImagens, "nao_necessaria");
    const remove = async () => ({ data: [], error: null });
    for (const status of [400, 403, 500]) {
        assert.equal(
            await removerObjetoConfirmado(
                {
                    remove,
                    exists: async () => ({ data: false, error: { status } }),
                },
                caminho
            ),
            false
        );
    }
    assert.equal(
        await removerObjetoConfirmado(
            {
                remove,
                exists: async () => ({ data: false, error: { status: 404 } }),
            },
            caminho
        ),
        true
    );
});

test("interface remove veículo e mantém aviso visível após limpeza pendente", async () => {
    const src = readFileSync(
        new URL("../../client/src/app/admin/disponiveis/page.tsx", import.meta.url),
        "utf8"
    );
    const js = ts.transpileModule(src, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    const state = [[{ id: 7 }], false, "", ""];
    let index = 0;
    let limpeza = "pendente";
    const jsx = (type, props) => ({ type, props: props ?? {} });
    const mods = {
        "react/jsx-runtime": { jsx, jsxs: jsx },
        "next/link": { __esModule: true, default: "link" },
        "next/navigation": { useRouter: () => ({ push() {} }) },
        react: {
            useState: () => {
                const i = index++;
                return [
                    state[i],
                    (v) => {
                        state[i] = typeof v === "function" ? v(state[i]) : v;
                    },
                ];
            },
            useEffect() {},
        },
        "lucide-react": { ArrowLeft: "icon" },
        "../../../components/admin/disponiveis/Acoes": { __esModule: true, default: "acoes" },
        "../../../lib/adminFetch": {
            adminFetch: async () => ({
                ok: true,
                status: 200,
                json: async () => ({ limpezaImagens: limpeza }),
            }),
        },
        "../../../lib/logger": { logError() {} },
        "../../../lib/env.client": { getPublicApiUrl: () => "https://example.invalid" },
    };
    const module = { exports: {} };
    vm.runInNewContext(js, { module, exports: module.exports, require: (name) => mods[name] });
    const render = () => {
        index = 0;
        return module.exports.default();
    };
    const find = (tree, predicate) => {
        if (!tree || typeof tree !== "object") return null;
        if (predicate(tree)) return tree;
        for (const child of [tree.props?.children].flat(Infinity)) {
            const result = find(child, predicate);
            if (result) return result;
        }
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
        assert.equal(
            find(render(), (node) => node.props?.role === "status"),
            null
        );
    }
});
