import assert from "node:assert/strict";
import { Readable } from "node:stream";
import test from "node:test";
import { receberImagens } from "../src/middlewares/uploadImagens.ts";
import { atualizarVeiculoSchema, criarVeiculoSchema } from "../src/schemas/veiculo.ts";

async function enviarImagens(arquivos) {
    const form = new FormData();
    for (const { tipo, tamanho } of arquivos) {
        form.append("imagens", new Blob([Buffer.alloc(tamanho)], { type: tipo }), "foto");
    }
    const multipart = new Response(form);
    const corpo = Buffer.from(await multipart.arrayBuffer());
    const req = Readable.from([corpo]);
    req.headers = {
        "content-type": multipart.headers.get("content-type"),
        "content-length": String(corpo.length),
    };
    await new Promise((resolve, reject) => {
        receberImagens(req, {}, (erro) => (erro ? reject(erro) : resolve()));
    });
    return req.files;
}

test("Multer aceita exatamente 5 MB, aceita JPEG, PNG e WebP e rejeita um byte a mais", async () => {
    const limite = 5 * 1024 * 1024;
    const arquivos = [
        { tipo: "image/jpeg", tamanho: limite },
        { tipo: "image/png", tamanho: 1 },
        { tipo: "image/webp", tamanho: 1 },
    ];
    const recebidos = await enviarImagens(arquivos);
    assert.deepEqual(recebidos.map(({ mimetype, size }) => ({ tipo: mimetype, tamanho: size })), arquivos);
    await assert.rejects(enviarImagens([{ tipo: "image/jpeg", tamanho: limite + 1 }]), {
        code: "LIMIT_FILE_SIZE",
    });
    await assert.rejects(enviarImagens([{ tipo: "image/gif", tamanho: 1 }]), /JPEG, PNG ou WebP/);
});

test("Multer e schemas de criação e edição aceitam 20 fotos e rejeitam 21", async () => {
    const arquivos = Array.from({ length: 21 }, () => ({ tipo: "image/png", tamanho: 1 }));
    assert.equal((await enviarImagens(arquivos.slice(0, 20))).length, 20);
    await assert.rejects(enviarImagens(arquivos), { code: "LIMIT_FILE_COUNT" });

    const veiculo = {
        nome: "Veículo sintético",
        km: 100,
        cor: "Azul",
        final_placa: 1,
        estado_ipva: true,
        preco: 10000,
        ano: 2020,
        cambio: "Manual",
        motor: "1.0",
        combustivel: "Flex",
        descricao: "Exemplo sintético",
        outras_infos: [],
    };
    for (const total of [20, 21]) {
        const urls = Array.from({ length: total }, (_, i) => `https://example.invalid/${i}.webp`);
        const criacao = criarVeiculoSchema.safeParse({ ...veiculo, imagens: urls });
        const edicao = atualizarVeiculoSchema.safeParse({
            imagens: urls.map((url, i) => (i === 0 ? { id: 1 } : { url })),
        });
        assert.equal(criacao.success, total === 20);
        assert.equal(edicao.success, total === 20);
    }
});
