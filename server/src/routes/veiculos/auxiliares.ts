import type { Response } from "express";

import { uuidOperacao } from "../../schemas/operacaoVeiculo.js";
import { ErroOperacaoVeiculo } from "../../services/operacoesVeiculo.js";

export function lerUuid(valor: unknown) {
    const resultado = uuidOperacao.safeParse(valor);

    if (!resultado.success) {
        throw new ErroOperacaoVeiculo("Identificador de operação ou fotografia inválido.", 400);
    }

    return resultado.data;
}

export function responderErroOperacao(res: Response, erro: ErroOperacaoVeiculo) {
    return res.status(erro.status).json({
        ok: false,
        erro: erro.message,
    });
}
