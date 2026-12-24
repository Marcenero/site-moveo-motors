import assert from "node:assert/strict";
import test from "node:test";

import { editarVeiculoNaTransacao } from "../src/services/editarVeiculo.ts";

const imagem = {
    id: 1,
    ordem: 0,
    url: "https://externo.example.invalid/1.webp",
    veiculoId: 7,
    objetoImagemId: null,
};

function ambiente(
    entrada,

    existente = {
        id: 7,
        nome: "Antigo",
        imagens: [imagem],
    }
) {
    const chamadas = [];
    const auditorias = [];

    let atual = existente;

    const tx = {
        $queryRaw: async () => {
            chamadas.push("lock");
        },

        veiculo: {
            findUnique: async () => atual,

            update: async ({ data }) => {
                chamadas.push("update");

                atual = {
                    ...atual,
                    ...data,
                };
            },

            findUniqueOrThrow: async () => atual,
        },
    };

    const executar = () =>
        editarVeiculoNaTransacao(
            tx,

            async (entrada, cliente) => {
                assert.equal(cliente, tx);

                auditorias.push(entrada);
            },

            {
                id: 7,
                operacaoId: "operacao-sintetica",
                adminId: "admin-sintetico",
                storageBase: "https://storage.example.invalid",
                entrada,
            }
        );

    return {
        executar,
        chamadas,
        auditorias,
    };
}

test("edição sem mudanças não escreve nem audita e preserva formato público das imagens", async () => {
    const { executar, chamadas, auditorias } = ambiente({
        nome: "Antigo",

        imagens: [{ id: 1 }],
    });

    const resultado = await executar();

    assert.equal(resultado.mensagem, "Nenhuma alteração foi realizada.");

    assert.deepEqual(chamadas, ["lock"]);

    assert.equal(auditorias.length, 0);

    assert.deepEqual(resultado.veiculo.imagens, [
        {
            id: 1,
            ordem: 0,
            url: imagem.url,
            veiculoId: 7,
        },
    ]);
});

test("edição de dados registra campos modificados na mesma transação", async () => {
    const { executar, chamadas, auditorias } = ambiente({
        nome: "Novo",
    });

    const resultado = await executar();

    assert.equal(resultado.veiculo.nome, "Novo");

    assert.deepEqual(chamadas, ["lock", "update"]);

    assert.equal(auditorias.length, 1);

    assert.deepEqual(auditorias[0].detalhes, {
        camposAlterados: ["nome"],
    });
});

test("edição de veículo inexistente e imagens duplicadas ou de outro veículo não escrevem", async () => {
    const casos = [
        [ambiente({}, null), 404],

        [
            ambiente({
                imagens: [{ id: 1 }, { id: 1 }],
            }),

            400,
        ],

        [
            ambiente({
                imagens: [{ id: 2 }],
            }),

            400,
        ],
    ];

    for (const [ctx, status] of casos) {
        await assert.rejects(ctx.executar, (erro) => erro.status === status);

        assert.deepEqual(ctx.chamadas, ["lock"]);

        assert.equal(ctx.auditorias.length, 0);
    }
});

test("reordenação, nova associação e retirada de foto preservam IDs e auditoria na transação", async () => {
    const outra = {
        ...imagem,
        id: 2,
        ordem: 1,
        url: "https://externo.example.invalid/2.webp",
    };

    const terceira = {
        ...imagem,
        id: 3,
        ordem: 2,
        url: "https://externo.example.invalid/3.webp",
    };

    const objetoId = "11111111-1111-4111-8111-111111111111";

    const storageBase = "https://storage.example.invalid";

    const urlNova = `${storageBase}/storage/v1/object/public/Imagens/veiculos/v2/${objetoId}.webp`;

    const operacaoId = "operacao-sintetica";

    let imagens = [imagem, outra, terceira];

    const removidas = [];
    const auditorias = [];

    const tx = {
        $queryRaw: async () => [],

        veiculo: {
            findUnique: async () => ({
                id: 7,
                imagens,
            }),

            findUniqueOrThrow: async () => ({
                id: 7,

                imagens: [...imagens].sort((a, b) => a.ordem - b.ordem),
            }),
        },

        objetoImagem: {
            findUnique: async () => ({
                id: objetoId,
                operacaoId,
            }),

            updateMany: async ({ where, data }) => {
                assert.equal(where.id, objetoId);
                assert.equal(where.estado, "PRONTO");
                assert.equal(data.estado, "ASSOCIADO");

                return {
                    count: 1,
                };
            },
        },

        imagemVeiculo: {
            deleteMany: async ({ where }) => {
                const mantidas = where.id.notIn;

                removidas.push(...imagens.filter((foto) => !mantidas.includes(foto.id)));

                imagens = imagens.filter((foto) => mantidas.includes(foto.id));
            },

            update: async ({ where, data }) => {
                imagens = imagens.map((foto) =>
                    foto.id === where.id ? { ...foto, ...data } : foto
                );
            },

            create: async ({ data }) => {
                imagens.push({
                    id: 4,
                    ...data,
                });
            },
        },
    };

    const resultado = await editarVeiculoNaTransacao(
        tx,

        async (evento, cliente) => {
            assert.equal(cliente, tx);

            auditorias.push(evento);
        },

        {
            id: 7,
            operacaoId,
            adminId: "admin-sintetico",
            storageBase,

            entrada: {
                imagens: [{ id: 2 }, { url: urlNova }, { id: 1 }],
            },
        }
    );

    assert.deepEqual(
        removidas.map(({ id }) => id),
        [3]
    );

    assert.deepEqual(
        resultado.veiculo.imagens.map(({ id, ordem }) => [id, ordem]),

        [
            [2, 0],
            [4, 1],
            [1, 2],
        ]
    );

    assert.equal(imagens.find(({ id }) => id === 4).objetoImagemId, objetoId);

    assert.deepEqual(
        auditorias[0].detalhes,

        {
            camposAlterados: ["imagens"],
        }
    );

    assert.equal(resultado.aviso, undefined);
});
