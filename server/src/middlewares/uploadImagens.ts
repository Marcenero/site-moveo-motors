import multer from "multer";
import {
    ERRO_FORMATO_IMAGEM,
    FORMATOS_IMAGEM,
    LIMITE_IMAGEM_BYTES,
    LIMITE_IMAGENS,
} from "../schemas/limitesImagens.js";

const tiposPermitidos = new Set(FORMATOS_IMAGEM.map((formato) => `image/${formato}`));

export const receberImagens = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: LIMITE_IMAGEM_BYTES,
        files: LIMITE_IMAGENS,
        fields: 0,
        parts: LIMITE_IMAGENS,
    },
    fileFilter: (_req, arquivo, callback) => {
        if (!tiposPermitidos.has(arquivo.mimetype)) {
            return callback(new Error(ERRO_FORMATO_IMAGEM));
        }
        callback(null, true);
    },
}).array("imagens", LIMITE_IMAGENS);
