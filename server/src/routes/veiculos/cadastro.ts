import type { Router } from "express";

import { exigirAdmin } from "../../middlewares/exigirAdmin.js";
import { AcaoAuditoria, ResultadoAuditoria } from "../../generated/prisma/enums.js";

import { prisma } from "../../services/prisma.js";
import { registrarAuditoria } from "../../services/audit.js";
import { criarVeiculoNaTransacao } from "../../services/criarVeiculo.js";
import { storageBase } from "../../services/storageImagens.js";

import {
    associarUploads,
    confirmarOperacao,
    ErroOperacaoVeiculo,
} from "../../services/operacoesVeiculo.js";

import { criarVeiculoSchema, formatarErrosZod } from "../../schemas/veiculo.js";

import { capturarErro } from "../../services/monitoring.js";
import { logError } from "../../services/logger.js";

import { lerUuid, responderErroOperacao } from "./auxiliares.js";

export function registrarCadastro(router: Router) {
    router.post("/", exigirAdmin, async (req, res) => {
        const resultado = criarVeiculoSchema.safeParse(req.body);

        if (!resultado.success) {
            return res.status(400).json({
                ok: false,
                erro: "Dados do veículo inválidos.",
                campos: formatarErrosZod(resultado.error),
            });
        }

        const { imagens, ...dadosVeiculo } = resultado.data;

        const adminId = res.locals.usuario.id;

        try {
            const id = lerUuid(req.header("x-operacao-id"));

            const resposta = await confirmarOperacao(
                prisma,

                {
                    id,
                    adminId,
                    tipo: "CADASTRO",
                    veiculoId: null,
                },

                resultado.data,

                async (tx) => {
                    const objetos = await associarUploads(tx, id, imagens, storageBase);

                    const veiculo = await criarVeiculoNaTransacao(
                        tx,
                        registrarAuditoria,

                        {
                            ...dadosVeiculo,

                            ...(imagens.length
                                ? {
                                      imagens: {
                                          create: imagens.map((url, ordem) => ({
                                              url,
                                              ordem,

                                              objetoImagem: {
                                                  connect: {
                                                      id: objetos.get(url)!,
                                                  },
                                              },
                                          })),
                                      },
                                  }
                                : {}),
                        },

                        adminId
                    );

                    return {
                        ok: true,
                        veiculo,
                    };
                }
            );

            return res.status(201).json(resposta);
        } catch (erro) {
            if (erro instanceof ErroOperacaoVeiculo) {
                return responderErroOperacao(res, erro);
            }

            capturarErro(erro, "database", "cadastrar_veiculo");

            logError("vehicle_create_failed", erro, {
                component: "database",
                operation: "cadastrar_veiculo",
                status: 500,
            });

            try {
                await registrarAuditoria({
                    acao: AcaoAuditoria.VEICULO_CRIADO,
                    resultado: ResultadoAuditoria.FALHA,
                    adminId,
                });
            } catch (erroAuditoria) {
                capturarErro(erroAuditoria, "audit", "registrar_falha_criacao");
            }

            return res.status(500).json({
                ok: false,
                erro: "Erro ao cadastrar veículo.",
            });
        }
    });
}
