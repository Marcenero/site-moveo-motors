import type { Router } from "express";

import { exigirAdmin } from "../../middlewares/exigirAdmin.js";
import { AcaoAuditoria, ResultadoAuditoria } from "../../generated/prisma/enums.js";

import {
    atualizarVeiculoSchema,
    formatarErrosZod,
    idVeiculoSchema,
} from "../../schemas/veiculo.js";

import { prisma } from "../../services/prisma.js";
import { registrarAuditoria } from "../../services/audit.js";
import { storageBase } from "../../services/storageImagens.js";

import { confirmarOperacao, ErroOperacaoVeiculo } from "../../services/operacoesVeiculo.js";

import { editarVeiculoNaTransacao } from "../../services/editarVeiculo.js";
import { capturarErro } from "../../services/monitoring.js";
import { logError } from "../../services/logger.js";

import { lerUuid, responderErroOperacao } from "./auxiliares.js";

export function registrarEdicao(router: Router) {
    router.patch("/:id", exigirAdmin, async (req, res) => {
        const resultadoParams = idVeiculoSchema.safeParse(req.params);

        if (!resultadoParams.success) {
            return res.status(400).json({
                ok: false,
                erro: "ID inválido.",
            });
        }

        const resultadoBody = atualizarVeiculoSchema.safeParse(req.body);

        if (!resultadoBody.success) {
            return res.status(400).json({
                ok: false,
                erro: "Dados do veículo inválidos.",
                campos: formatarErrosZod(resultadoBody.error),
            });
        }

        const { id } = resultadoParams.data;

        const usuario = res.locals.usuario;

        try {
            const operacaoId = lerUuid(req.header("x-operacao-id"));

            const resposta = await confirmarOperacao(
                prisma,

                {
                    id: operacaoId,
                    adminId: usuario.id,
                    tipo: "EDICAO",
                    veiculoId: id,
                },

                resultadoBody.data,

                (tx) =>
                    editarVeiculoNaTransacao(tx, registrarAuditoria, {
                        id,
                        operacaoId,
                        adminId: usuario.id,
                        storageBase,
                        entrada: resultadoBody.data,
                    })
            );

            return res.json(resposta);
        } catch (error) {
            if (error instanceof ErroOperacaoVeiculo) {
                return responderErroOperacao(res, error);
            }

            capturarErro(error, "database", "atualizar_veiculo");

            logError("vehicle_update_failed", error, {
                component: "database",
                operation: "editar_veiculo",
                status: 500,
            });

            try {
                await registrarAuditoria({
                    acao: AcaoAuditoria.VEICULO_ATUALIZADO,
                    resultado: ResultadoAuditoria.FALHA,
                    adminId: usuario.id,
                    veiculoId: id,
                });
            } catch (erroAuditoria) {
                capturarErro(erroAuditoria, "audit", "registrar_falha_atualizacao");

                logError("vehicle_update_failure_audit_failed", error, {
                    component: "audit",
                    operation: "registrar_falha_atualizacao",
                });
            }

            return res.status(500).json({
                ok: false,
                erro: "Erro inesperado ao editar veículo.",
            });
        }
    });
}
