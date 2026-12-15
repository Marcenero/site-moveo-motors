import { z } from "zod";
import { LIMITE_IMAGENS } from "./limitesImagens.js";

export const uuidOperacao = z.uuid().transform((id) => id.toLowerCase());
const fotoIds = z.array(uuidOperacao).max(LIMITE_IMAGENS)
    .refine((ids) => new Set(ids).size === ids.length);

export const abrirOperacaoSchema = z.discriminatedUnion("tipo", [
    z.strictObject({ id: uuidOperacao, tipo: z.literal("CADASTRO"), fotoIds }),
    z.strictObject({ id: uuidOperacao, tipo: z.literal("EDICAO"), fotoIds, veiculoId: z.number().int().positive() }),
]);
