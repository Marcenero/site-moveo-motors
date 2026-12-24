// Regras de validação e processamento de fotografias
import sharp, { type Metadata } from "sharp";

import { FORMATOS_IMAGEM } from "../schemas/limitesImagens.js";
import { ErroOperacaoVeiculo } from "./operacoesVeiculo.js";

const MAX_IMAGE_WIDTH = 8000;
const MAX_IMAGE_HEIGHT = 8000;
const MAX_IMAGE_PIXELS = 40_000_000;

async function validarImagem(arquivo: Express.Multer.File) {
    let metadata: Metadata;

    try {
        metadata = await sharp(arquivo.buffer, {
            limitInputPixels: MAX_IMAGE_PIXELS,
        }).metadata();
    } catch {
        throw new ErroOperacaoVeiculo(
            "A imagem está corrompida ou possui dimensões inválidas.",
            400
        );
    }

    const { width, height, format } = metadata;

    if (!width || !height || !format) {
        throw new ErroOperacaoVeiculo("Não foi possível identificar as dimensões da imagem.", 400);
    }

    if (!FORMATOS_IMAGEM.includes(format)) {
        throw new ErroOperacaoVeiculo(
            "Formato real da imagem não permitido. Utilize JPEG, PNG ou WebP.",
            400
        );
    }

    if (width > MAX_IMAGE_WIDTH || height > MAX_IMAGE_HEIGHT) {
        throw new ErroOperacaoVeiculo(
            `A imagem excede a resolução máxima de ${MAX_IMAGE_WIDTH}x${MAX_IMAGE_HEIGHT}px.`,
            400
        );
    }

    const totalPixels = width * height;

    if (totalPixels > MAX_IMAGE_PIXELS) {
        throw new ErroOperacaoVeiculo("A imagem possui resolução total muito alta.", 400);
    }
}

export async function processarImagemVeiculo(arquivo: Express.Multer.File) {
    await validarImagem(arquivo);

    return sharp(arquivo.buffer, {
        limitInputPixels: MAX_IMAGE_PIXELS,
    })
        .rotate()
        .resize({
            width: 1920,
            height: 1920,
            fit: "inside",
            withoutEnlargement: true,
        })
        .webp({
            quality: 82,
            effort: 4,
        })
        .toBuffer();
}
