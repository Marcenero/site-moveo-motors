import assert from "node:assert/strict";
import test from "node:test";
import { classificarImagem, PREFIXO_IMAGENS } from "../src/services/caminhosImagens.ts";
import {
    associarUploads, confirmarOperacao, reservarUpload,
} from "../src/services/operacoesVeiculo.ts";
import { reconciliarImagens, relatarLegado } from "../src/services/reconciliarImagens.ts";

const base = "https://storage.example.invalid";
const uuid = "11111111-1111-4111-8111-111111111111";
const fotoId = "22222222-2222-4222-8222-222222222222";
const caminho = PREFIXO_IMAGENS + uuid + ".webp";
const url = base + "/storage/v1/object/public/Imagens/" + caminho;
const entrada = { id: uuid, adminId: "admin-a", tipo: "CADASTRO", veiculoId: null };

test("classificador valida origem, bucket, caminho e representação da URL", () => {
    assert.deepEqual(classificarImagem(url, base), { tipo: "gerenciada", caminho });
    assert.equal(classificarImagem(url.replace("/v2/", "/"), base).tipo, "legada");
    assert.equal(classificarImagem("https://fora.example.invalid/foto.webp", base).tipo, "externa");
    for (const variante of [
        url.replace("storage.example.invalid", "fora.example.invalid"),
        url.replace("/Imagens/", "/Outro/"),
        url.replace("/v2/", "/v2/outro/../"),
        url.replace("/v2/", "/v2/%2e/"),
        url.replace("https://", "https://credencial@"),
        url.replace("/v2/", "/v2/%2f"),
        url + "?download",
        url + "#capa",
    ]) assert.equal(classificarImagem(variante, base).tipo, "incerta", variante);
});

test("confirmação repete o resultado sem criar novamente e rejeita alteração ou outro administrador", async () => {
    let criacoes = 0;
    let operacao = { ...entrada, expiraEm: new Date(Date.now() + 60_000) };
    const chamadas = [];
    const tx = {
        $queryRaw: async (partes) => chamadas.push(partes.join("")),
        operacaoVeiculo: {
            findUnique: async () => operacao,
            update: async ({ data }) => { operacao = { ...operacao, ...data }; },
        },
        objetoImagem: { updateMany: async () => ({ count: 0 }) },
    };
    const db = { $transaction: async (fn) => fn(tx) };
    const gravar = async () => {
        criacoes++;
        return { ok: true, veiculo: { id: 42 } };
    };
    const primeiro = await confirmarOperacao(db, entrada, { nome: "Teste" }, gravar);
    assert.deepEqual(await confirmarOperacao(db, entrada, { nome: "Teste" }, gravar), primeiro);
    await assert.rejects(confirmarOperacao(db, entrada, { nome: "Outro" }, gravar), { status: 409 });
    await assert.rejects(confirmarOperacao(db, { ...entrada, adminId: "admin-b" }, {}, gravar), { status: 404 });
    assert.equal(criacoes, 1);
    assert.ok(chamadas.every((sql) => sql.includes("FOR UPDATE")));
});

test("upload reusa arquivo pronto, espera lease ativo e cria novo caminho após perda do lease", async () => {
    const buffer = Buffer.from("conteúdo sintético");
    let anterior;
    const tx = {
        $queryRaw: async () => [],
        operacaoVeiculo: {
            findUnique: async () => ({
                ...entrada, expiraEm: new Date(Date.now() + 60_000), fotosSelecionadas: [fotoId],
            }),
        },
        objetoImagem: {
            findFirst: async ({ where }) => where.conteudoHash ? null : anterior,
            create: async ({ data }) => ({ ...data, estado: "ENVIANDO" }),
            updateMany: async () => ({ count: 1 }),
        },
    };
    const db = { $transaction: async (fn) => fn(tx) };
    const primeiro = await reservarUpload(db, uuid, entrada.adminId, fotoId, buffer);
    anterior = primeiro.objeto;
    await assert.rejects(reservarUpload(db, uuid, entrada.adminId, fotoId, buffer), { status: 409 });
    anterior = { ...anterior, leaseAte: new Date(0) };
    const segundo = await reservarUpload(db, uuid, entrada.adminId, fotoId, buffer);
    assert.notEqual(segundo.objeto.caminho, primeiro.objeto.caminho);
    anterior = { ...segundo.objeto, estado: "PRONTO" };
    assert.deepEqual(await reservarUpload(db, uuid, entrada.adminId, fotoId, buffer), { objeto: anterior, pronto: true });
    await assert.rejects(reservarUpload(db, uuid, entrada.adminId, uuid, buffer), { status: 409 });
});

test("associação exige objeto da operação e atualização condicional de PRONTO para ASSOCIADO", async () => {
    let operacaoId = "outro";
    let count = 0;
    const tx = { objetoImagem: {
        findUnique: async () => ({ id: uuid, operacaoId }),
        updateMany: async ({ where, data }) => {
            assert.deepEqual(where, { id: uuid, estado: "PRONTO" });
            assert.deepEqual(data, { estado: "ASSOCIADO", limparApos: null });
            return { count };
        },
    } };
    await assert.rejects(associarUploads(tx, uuid, [url], base), { status: 400 });
    operacaoId = uuid;
    await assert.rejects(associarUploads(tx, uuid, [url], base), { status: 409 });
    count = 1;
    assert.equal((await associarUploads(tx, uuid, [url], base)).get(url), uuid);
    await assert.rejects(associarUploads(tx, uuid, [url, url], base), { status: 400 });
});

test("relatório não tenta remover e execução revalida referências antes de reservar", async () => {
    const candidato = { id: uuid, caminho, estado: "DESCARTADO" };
    let remocoes = 0;
    let verificacoes = 0;
    const db = {
        objetoImagem: { findMany: async ({ where }) => {
            assert.deepEqual(where.imagens, { none: {} });
            return [candidato];
        } },
        $transaction: async (fn) => fn({
            $queryRaw: async () => [],
            objetoImagem: { findFirst: async ({ where }) => {
                verificacoes++;
                assert.equal(where.id, uuid);
                assert.deepEqual(where.imagens, { none: {} });
                return null;
            } },
        }),
    };
    const storage = { remove: async () => { remocoes++; } };
    assert.deepEqual(await reconciliarImagens(db, storage), { modo: "relatorio", candidatos: [candidato] });
    assert.equal(verificacoes, 0);
    await reconciliarImagens(db, storage, true);
    assert.equal(verificacoes, 1);
    assert.equal(remocoes, 0);
});

test("resposta ambígua mantém exclusão pendente com prazo e token da tentativa", async () => {
    const candidato = { id: uuid, caminho, estado: "DESCARTADO" };
    const chamadas = [];
    const db = {
        objetoImagem: {
            findMany: async () => [candidato],
            updateMany: async (dados) => { chamadas.push(dados); return { count: 1 }; },
        },
        $transaction: async (fn) => fn({
            $queryRaw: async () => [],
            objetoImagem: {
                findFirst: async () => candidato,
                update: async ({ data }) => {
                    assert.equal(data.estado, "EXCLUINDO");
                    return { ...candidato, tentativas: 2 };
                },
            },
        }),
    };
    const storage = {
        remove: async () => ({ data: [], error: null }),
        exists: async () => ({ data: false, error: { status: 403 } }),
    };
    assert.equal((await reconciliarImagens(db, storage, true)).pendentes, 1);
    assert.deepEqual(chamadas[0].where, { id: uuid, estado: "EXCLUINDO", tentativas: 2 });
    assert.ok(chamadas[0].data.limparApos > new Date());
    assert.match(chamadas[0].data.ultimaFalha, /não confirmada/);
});

test("inventário legado preserva referências reconhecidas e suspende candidatos diante de aliases incertos", async () => {
    const legado = url.replace("/v2/", "/");
    let referencias = [{ url: legado }];
    const db = { imagemVeiculo: { findMany: async () => referencias } };
    const antigo = new Date(Date.now() - 48 * 60 * 60_000).toISOString();
    const outro = "22222222-2222-4222-8222-222222222222.webp";
    const storage = { list: async () => ({
        data: [{ name: `${uuid}.webp`, created_at: antigo }, { name: outro, created_at: antigo }],
        error: null,
    }) };
    assert.deepEqual((await relatarLegado(db, storage, base)).candidatos, [`veiculos/${outro}`]);
    referencias = [{ url: legado + "?token=sintetico" }];
    assert.equal((await relatarLegado(db, storage, base)).referenciasIncertas, 1);
    assert.deepEqual((await relatarLegado(db, storage, base)).candidatos, []);
});
