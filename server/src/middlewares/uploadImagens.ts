import multer from "multer";
import {
    ERRO_FORMATO_IMAGEM,
    FORMATOS_IMAGEM,
    LIMITE_IMAGEM_BYTES,
} from "../schemas/limitesImagens.js";

const tiposPermitidos = new Set(FORMATOS_IMAGEM.map((formato) => `image/${formato}`));

export const receberUmaImagem = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: LIMITE_IMAGEM_BYTES,
        files: 1,
        fields: 0,
        parts: 1,
    },
    fileFilter: (_req, arquivo, callback) => {
        if (!tiposPermitidos.has(arquivo.mimetype)) {
            return callback(new Error(ERRO_FORMATO_IMAGEM));
        }
        callback(null, true);
    },
}).array("imagens", 1);
