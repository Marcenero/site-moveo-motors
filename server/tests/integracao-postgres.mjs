import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { setTimeout as esperar } from "node:timers/promises";
import { after, test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../dist/generated/prisma/client.js";
import { Pool } from "pg";
import { criarVeiculoNaTransacao } from "../dist/services/criarVeiculo.js";
import { associarUploads, confirmarOperacao } from "../dist/services/operacoesVeiculo.js";
import { reconciliarImagens } from "../dist/services/reconciliarImagens.js";
import { editarVeiculoNaTransacao } from "../dist/services/editarVeiculo.js";

const conexao = new URL(
    process.env.MOVEO_INTEGRATION_DATABASE_URL ?? "postgresql://invalid.invalid"
);
assert.match(conexao.protocol, /^postgres(?:ql)?:$/);
assert.ok(["127.0.0.1", "[::1]", "localhost"].includes(conexao.hostname));
assert.match(conexao.pathname, /^\/moveo_integracao_[a-z0-9_]+$/);

const schema = `moveo_it_${randomUUID().replaceAll("-", "")}`;
const admin = new Pool({ connectionString: conexao.href });
await admin.query(`CREATE SCHEMA "${schema}"`);
conexao.searchParams.set("options", `-c search_path=${schema}`);
const bootstrap = new Pool({ connectionString: conexao.href });
try {
    const pasta = new URL("../prisma/migrations/", import.meta.url);
    const diretorios = await readdir(pasta, { withFileTypes: true });
    for (const nome of diretorios
        .filter((item) => item.isDirectory())
        .map((item) => item.name)
        .sort()) {
        await bootstrap.query(await readFile(new URL(`${nome}/migration.sql`, pasta), "utf8"));
    }
} finally {
    await bootstrap.end();
}

const cliente = () =>
    new PrismaClient({ adapter: new PrismaPg({ connectionString: conexao.href }, { schema }) });
const banco = cliente();
const concorrente = cliente();
after(async () => {
    await Promise.all([banco.$disconnect(), concorrente.$disconnect()]);
    try {
        await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
    } finally {
        await admin.end();
    }
});

const origem = "https://storage.example.invalid";
const veiculo = {
    nome: "Integração fictícia",
    km: 100,
    cor: "Azul",
    final_placa: 0,
    estado_ipva: false,
    preco: 15000,
    ano: 2020,
    cambio: "Manual",
    motor: "1.0",
    combustivel: "Flex",
    descricao: "Registro sintético",
    outras_infos: [],
};
const operacao = (expirou = false) => ({
    id: randomUUID(),
    adminId: "integracao-sintetica",
    tipo: "CADASTRO",
    veiculoId: null,
    fotosSelecionadas: [],
    expiraEm: new Date(Date.now() + (expirou ? -60000 : 60000)),
});

async function criarObjeto(estado, expirou = true) {
    const id = randomUUID();
    const op = operacao(expirou);
    await banco.operacaoVeiculo.create({ data: op });
    const objeto = await banco.objetoImagem.create({
        data: {
            id,
            fotoId: randomUUID(),
            operacaoId: op.id,
            bucket: "Imagens",
            caminho: `veiculos/v2/${id}.webp`,
            estado,
            conteudoHash: "sintetico",
            limparApos: new Date(Date.now() - 1000),
        },
    });
    return { ...objeto, url: `${origem}/storage/v1/object/public/Imagens/${objeto.caminho}` };
}

function sinal() {
    let liberar;
    const pronto = new Promise((resolve) => {
        liberar = resolve;
    });
    return { pronto, liberar };
}

test("duas conexões confirmam a mesma operação com um veículo e uma auditoria", async () => {
    const op = operacao();
    await banco.operacaoVeiculo.create({ data: op });
    const confirmar = (db) =>
        confirmarOperacao(db, op, veiculo, async (tx) => {
            const criado = await criarVeiculoNaTransacao(
                tx,
                (evento, transacao) => transacao.logAuditoria.create({ data: evento }),
                veiculo,
                op.adminId
            );
            await esperar(100);
            return { ok: true, id: criado.id };
        });
    const [primeiro, segundo] = await Promise.all([confirmar(banco), confirmar(concorrente)]);
    assert.deepEqual(segundo, primeiro);
    assert.equal(await banco.logAuditoria.count({ where: { veiculoId: primeiro.id } }), 1);
    await assert.rejects(
        confirmarOperacao(concorrente, op, { ...veiculo, km: 99 }, () => {
            assert.fail("payload divergente não deve repetir a gravação");
        }),
        { status: 409 }
    );
});

test("associação sob lock é visível ao reconciliador antes da remoção", async () => {
    const objeto = await criarObjeto("PRONTO");
    const associado = sinal();
    const liberar = sinal();
    const transacao = banco.$transaction(async (tx) => {
        const ids = await associarUploads(tx, objeto.operacaoId, [objeto.url], origem);
        await tx.veiculo.create({
            data: {
                ...veiculo,
                imagens: { create: { url: objeto.url, objetoImagemId: ids.get(objeto.url) } },
            },
        });
        associado.liberar();
        await liberar.pronto;
    });
    await Promise.race([associado.pronto, transacao]);
    let removido = false;
    const worker = reconciliarImagens(
        concorrente,
        {
            remove: async () => {
                removido = true;
                return { data: [], error: null };
            },
            exists: async () => ({ data: true, error: null }),
        },
        true
    );
    try {
        await esperar(100);
    } finally {
        liberar.liberar();
        await Promise.all([transacao, worker]);
    }
    assert.equal(removido, false);
    assert.equal(await banco.imagemVeiculo.count({ where: { objetoImagemId: objeto.id } }), 1);
});

test("reserva de limpeza bloqueia associação e um segundo worker; interrupção pode ser retomada", async () => {
    const objeto = await criarObjeto("PRONTO");
    const removendo = sinal();
    const liberar = sinal();
    const armazenamento = {
        remove: async () => {
            removendo.liberar();
            await liberar.pronto;
            return { data: [], error: null };
        },
        exists: async () => ({ data: true, error: null }),
    };
    const worker = reconciliarImagens(banco, armazenamento, true);
    await removendo.pronto;
    try {
        const reserva = await concorrente.objetoImagem.findUniqueOrThrow({
            where: { id: objeto.id },
        });
        assert.equal(reserva.estado, "EXCLUINDO");
        await assert.rejects(
            concorrente.$transaction((tx) =>
                associarUploads(tx, objeto.operacaoId, [objeto.url], origem)
            ),
            { status: 409 }
        );
        const outro = await reconciliarImagens(
            concorrente,
            {
                remove: async () => assert.fail("segundo worker não deve remover"),
                exists: async () => assert.fail("segundo worker não deve consultar Storage"),
            },
            true
        );
        assert.equal(outro.confirmados, 0);
    } finally {
        liberar.liberar();
        await worker;
    }
    await banco.objetoImagem.update({
        where: { id: objeto.id },
        data: { limparApos: new Date(0) },
    });
    const recuperado = await reconciliarImagens(
        concorrente,
        {
            remove: async (paths) => ({
                data: paths.map((name) => ({ name, bucket_id: "Imagens" })),
                error: null,
            }),
            exists: async () => assert.fail("remoção exata dispensa consulta"),
        },
        true
    );
    assert.equal(recuperado.confirmados, 1);
    assert.equal(
        (await banco.objetoImagem.findUniqueOrThrow({ where: { id: objeto.id } })).estado,
        "EXCLUIDO"
    );
});

test("relatório e execução preservam operação válida e objeto com duas referências", async () => {
    const pendente = await criarObjeto("PRONTO", false);
    const compartilhado = await criarObjeto("ASSOCIADO");
    for (let i = 0; i < 2; i++) {
        await banco.veiculo.create({
            data: {
                ...veiculo,
                imagens: {
                    create: { url: compartilhado.url, objetoImagemId: compartilhado.id },
                },
            },
        });
    }
    const storage = {
        remove: async () => assert.fail("foto protegida não deve ser removida"),
        exists: async () => assert.fail("foto protegida não deve ser consultada"),
    };
    const relatorio = await reconciliarImagens(banco, storage);
    assert.ok(
        relatorio.candidatos.every(({ id }) => id !== pendente.id && id !== compartilhado.id)
    );
    await reconciliarImagens(concorrente, storage, true);
});

test("duas confirmações da edição preservam ordem, associação, descarte e auditoria única", async () => {
    const removida = await criarObjeto("ASSOCIADO", false);

    const criado = await banco.veiculo.create({
        data: {
            ...veiculo,

            imagens: {
                create: [
                    {
                        url: removida.url,
                        objetoImagemId: removida.id,
                        ordem: 0,
                    },

                    {
                        url: "https://externo.example.invalid/legada.webp",
                        ordem: 1,
                    },
                ],
            },
        },

        include: {
            imagens: {
                orderBy: {
                    ordem: "asc",
                },
            },
        },
    });

    const fotoId = randomUUID();
    const idNova = randomUUID();

    const op = {
        ...operacao(),
        tipo: "EDICAO",
        veiculoId: criado.id,
        fotosSelecionadas: [fotoId],
    };

    await banco.operacaoVeiculo.create({
        data: op,
    });

    const caminho = `veiculos/v2/${idNova}.webp`;

    await banco.objetoImagem.create({
        data: {
            id: idNova,
            fotoId,
            operacaoId: op.id,
            bucket: "Imagens",
            caminho,
            estado: "PRONTO",
            conteudoHash: "sintetico",
        },
    });

    const entrada = {
        nome: "Editado",

        imagens: [
            {
                url: `${origem}/storage/v1/object/public/Imagens/${caminho}`,
            },

            {
                id: criado.imagens[1].id,
            },
        ],
    };

    const confirmar = (db) =>
        confirmarOperacao(
            db,
            op,
            entrada,

            (tx) =>
                editarVeiculoNaTransacao(
                    tx,

                    (evento, transacao) =>
                        transacao.logAuditoria.create({
                            data: evento,
                        }),

                    {
                        id: criado.id,
                        operacaoId: op.id,
                        adminId: op.adminId,
                        storageBase: origem,
                        entrada,
                    }
                )
        );

    const [primeira, segunda] = await Promise.all([confirmar(banco), confirmar(concorrente)]);

    assert.deepEqual(primeira, segunda);

    assert.equal(primeira.veiculo.nome, "Editado");

    assert.ok(primeira.aviso);

    const fotos = await banco.imagemVeiculo.findMany({
        where: {
            veiculoId: criado.id,
        },

        orderBy: {
            ordem: "asc",
        },
    });

    assert.equal(fotos.length, 2);

    assert.equal(fotos[0].objetoImagemId, idNova);

    assert.equal(fotos[1].id, criado.imagens[1].id);

    assert.equal(
        (
            await banco.objetoImagem.findUniqueOrThrow({
                where: {
                    id: idNova,
                },
            })
        ).estado,

        "ASSOCIADO"
    );

    assert.equal(
        (
            await banco.objetoImagem.findUniqueOrThrow({
                where: {
                    id: removida.id,
                },
            })
        ).estado,

        "DESCARTADO"
    );

    assert.equal(
        await banco.logAuditoria.count({
            where: {
                veiculoId: criado.id,
                acao: "VEICULO_ATUALIZADO",
            },
        }),

        1
    );
});
