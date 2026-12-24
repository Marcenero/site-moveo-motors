import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";

import { processarImagemVeiculo } from "../src/services/processarImagemVeiculo.ts";

test("imagem válida é convertida em WebP, sem ampliação", async () => {
    const buffer = await sharp({
        create: {
            width: 64,
            height: 32,
            channels: 3,
            background: "#ffffff",
        },
    })
        .png()
        .toBuffer();

    const resultado = await processarImagemVeiculo({ buffer });

    const meta = await sharp(resultado).metadata();

    assert.equal(meta.format, "webp");
    assert.equal(meta.width, 64);
    assert.equal(meta.height, 32);
});

test("imagem corrompida ou dimensões acima do limite continuam retornando erro 400", async () => {
    await assert.rejects(
        processarImagemVeiculo({
            buffer: Buffer.from("imagem inválida"),
        }),

        (erro) => erro.status === 400
    );

    const buffer = await sharp({
        create: {
            width: 8001,
            height: 1,
            channels: 3,
            background: "#ffffff",
        },
    })
        .png()
        .toBuffer();

    await assert.rejects(
        processarImagemVeiculo({ buffer }),

        (erro) => erro.status === 400 && /resolução máxima/.test(erro.message)
    );
});
