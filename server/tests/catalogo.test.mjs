import assert from "node:assert/strict";
import test from "node:test";

import {
    buscarCatalogo,
    criarCarregadorCatalogo,
    estadoExibicao,
    FalhaCatalogo,
    validarCatalogo,
} from "../../client/src/lib/catalogo.ts";

const carro = {
    id: 1,
    nome: "Veículo sintético",
    ano: 2024,
    preco: 90000,
    km: 10000,
    cambio: "Automático",
    combustivel: "Flex",
    estado_ipva: true,
    imagens: [
        {
            id: 1,
            url: "https://storage.example.com/storage/v1/object/public/Imagens/car.jpg",
        },
    ],
};

const api = "https://api.example.com";

const json = (dados, status = 200) =>
    new Response(JSON.stringify(dados), { status });

const signal = () => new AbortController().signal;

const falha = (codigo, status) => erro =>
    erro instanceof FalhaCatalogo &&
    erro.codigo === codigo &&
    (status === undefined || erro.status === status);

test("aceita contrato real e lista direta; distingue sucesso vazio", () => {
    assert.deepEqual(
        validarCatalogo({ ok: true, total: 1, veiculos: [carro] }),
        [carro]
    );

    assert.deepEqual(validarCatalogo([carro]), [carro]);

    assert.deepEqual(
        validarCatalogo({ ok: true, total: 0, veiculos: [] }),
        []
    );

    assert.deepEqual(validarCatalogo([]), []);

    assert.deepEqual(
        validarCatalogo([{ ...carro, imagens: [] }]),
        [{ ...carro, imagens: [] }]
    );
});

test("payload inválido ou parcialmente inválido não vira estoque vazio", () => {
    for (const dados of [
        null,
        {},
        "erro",
        { veiculos: null },
        { ok: false, veiculos: [] },
        { ok: true, total: 2, veiculos: [carro] },
        [null],
        [{}],
        [{ ...carro, nome: null }],
        [{ ...carro, preco: "90000" }],
        [{ ...carro, km: -1 }],
        [{ ...carro, estado_ipva: "true" }],
        [{ ...carro, imagens: [null] }],
        [{ ...carro, imagens: [{ id: 1, url: "javascript:void(0)" }] }],
        [carro, {}],
        [carro, carro],
    ]) {
        assert.throws(() => validarCatalogo(dados), falha("payload"));
    }
});

test("separa carregamento, erro, catálogo vazio, filtros sem resultados e veículos", () => {
    assert.equal(
        estadoExibicao({ status: "carregando" }, 0),
        "carregando"
    );

    assert.equal(
        estadoExibicao({ status: "erro" }, 0),
        "erro"
    );

    assert.equal(
        estadoExibicao({ status: "sucesso", veiculos: [] }, 0),
        "vazio"
    );

    const sucesso = {
        status: "sucesso",
        veiculos: [carro],
    };

    assert.equal(estadoExibicao(sucesso, 0), "sem-resultados");
    assert.equal(estadoExibicao(sucesso, 1), "veiculos");
    assert.equal(estadoExibicao(sucesso), "veiculos");
});

test("HTTP não OK é erro, mesmo com corpo vazio válido", async () => {
    await assert.rejects(
        buscarCatalogo(api, signal(), 1000, async () => json([], 500)),
        falha("http", 500)
    );

    await assert.rejects(
        buscarCatalogo(api, signal(), 1000, async () => json([], 503)),
        falha("http", 503)
    );
});

test("rede indisponível, JSON inválido e contrato inválido têm falhas distintas", async () => {
    await assert.rejects(
        buscarCatalogo(api, signal(), 1000, async () => {
            throw new TypeError("offline");
        }),
        falha("rede")
    );

    await assert.rejects(
        buscarCatalogo(api, signal(), 1000, async () =>
            new Response("<html>erro</html>")
        ),
        falha("payload")
    );

    await assert.rejects(
        buscarCatalogo(api, signal(), 1000, async () =>
            json({ erro: "detalhes internos" })
        ),
        falha("payload")
    );
});

test("timeout cancela tanto requisição quanto leitura de corpo lentas", async () => {
    for (const duranteCorpo of [false, true]) {
        let cancelado = false;

        const requisitar = async (_, init) => {
            init.signal.addEventListener(
                "abort",
                () => {
                    cancelado = true;
                },
                { once: true }
            );

            if (duranteCorpo) {
                return {
                    ok: true,
                    json: () => new Promise(() => {}),
                };
            }

            return new Promise(() => {});
        };

        await assert.rejects(
            buscarCatalogo(api, signal(), 10, requisitar),
            falha("timeout")
        );

        assert.equal(cancelado, true);
    }
});

test("cancelamento externo termina a consulta e propaga AbortError", async () => {
    const externo = new AbortController();
    let interno;

    const consulta = buscarCatalogo(
        api,
        externo.signal,
        1000,
        async (_, init) => {
            interno = init.signal;
            return new Promise(() => {});
        }
    );

    externo.abort();

    await assert.rejects(consulta, {
        name: "AbortError",
    });

    assert.equal(interno.aborted, true);
});

test("nova tentativa recupera catálogo após HTTP 500 e evita cache", async () => {
    const estados = [];
    const erros = [];

    let tentativas = 0;

    const carregador = criarCarregadorCatalogo(s =>
        buscarCatalogo(api, s, 1000, async (url, init) => {
            assert.equal(url, api + "/veiculos");
            assert.equal(init.cache, "no-store");

            return ++tentativas === 1
                ? json([], 500)
                : json({
                    ok: true,
                    total: 1,
                    veiculos: [carro],
                });
        })
    );

    await carregador.carregar(
        e => estados.push(e),
        e => erros.push(e)
    );

    await carregador.carregar(
        e => estados.push(e),
        e => erros.push(e)
    );

    assert.deepEqual(estados, [
        { status: "erro" },
        { status: "sucesso", veiculos: [carro] },
    ]);

    assert.equal(erros.length, 1);
    assert.equal(erros[0].status, 500);
});

test("resposta antiga não sobrescreve nova tentativa; cancelamento não registra erro", async () => {
    const pendentes = [];
    const estados = [];
    const erros = [];

    const carregador = criarCarregadorCatalogo(s =>
        new Promise((resolve, reject) =>
            pendentes.push({ s, resolve, reject })
        )
    );

    const a = carregador.carregar(
        e => estados.push(e),
        e => erros.push(e)
    );

    const b = carregador.carregar(
        e => estados.push(e),
        e => erros.push(e)
    );

    assert.equal(pendentes[0].s.aborted, true);

    pendentes[1].resolve([carro]);

    await b;

    pendentes[0].reject(new Error("resposta antiga"));

    await a;

    assert.deepEqual(estados, [
        { status: "sucesso", veiculos: [carro] },
    ]);

    assert.deepEqual(erros, []);

    const c = carregador.carregar(
        e => estados.push(e),
        e => erros.push(e)
    );

    carregador.cancelar();

    assert.equal(pendentes[2].s.aborted, true);

    pendentes[2].resolve([]);

    await c;

    assert.equal(estados.length, 1);
});