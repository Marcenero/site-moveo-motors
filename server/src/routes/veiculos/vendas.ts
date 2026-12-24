// Agrupa as rotas referentes às vendas e ao histórico do dashboard
import type { Router } from "express";

import type { Prisma } from "../../generated/prisma/client.js";
import { AcaoAuditoria, ResultadoAuditoria } from "../../generated/prisma/enums.js";

import { exigirAdmin } from "../../middlewares/exigirAdmin.js";

import { prisma } from "../../services/prisma.js";
import { registrarAuditoria } from "../../services/audit.js";
import { storageBase } from "../../services/storageImagens.js";

import {
    bloquearVeiculo,
    ErroOperacaoVeiculo,
    registrarImagensDesvinculadas,
} from "../../services/operacoesVeiculo.js";

import { capturarErro } from "../../services/monitoring.js";
import { logError, logInfo } from "../../services/logger.js";

import { responderErroOperacao } from "./auxiliares.js";

function dataStringParaDate(data: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
        throw new Error(`Data inválida: ${data}`);
    }

    const ano = Number(data.slice(0, 4));

    const mes = Number(data.slice(5, 7));

    const dia = Number(data.slice(8, 10));

    return new Date(Date.UTC(ano, mes - 1, dia));
}

function dateParaDataString(data: Date) {
    return data.toISOString().slice(0, 10);
}

function pegarDataHojeBrasil() {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Sao_Paulo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
}

async function incrementarVendaDoDia(tx: Prisma.TransactionClient) {
    const dataHoje = dataStringParaDate(pegarDataHojeBrasil());

    await tx.vendaDia.upsert({
        where: {
            data: dataHoje,
        },

        update: {
            quantidade: {
                increment: 1,
            },
        },

        create: {
            data: dataHoje,
            quantidade: 1,
        },
    });
}

export function registrarHistoricoVendas(router: Router) {
    router.get(
        "/vendas/ultimos-45-dias",
        exigirAdmin,

        async (req, res) => {
            try {
                const hoje = new Date();

                const datas = Array.from(
                    { length: 45 },

                    (_, index) => {
                        const data = new Date(hoje);

                        data.setDate(hoje.getDate() - (44 - index));

                        return new Intl.DateTimeFormat("en-CA", {
                            timeZone: "America/Sao_Paulo",
                            year: "numeric",
                            month: "2-digit",
                            day: "2-digit",
                        }).format(data);
                    }
                );

                const datasDate = datas.map(dataStringParaDate);

                const vendas = await prisma.vendaDia.findMany({
                    where: {
                        data: {
                            in: datasDate,
                        },
                    },

                    select: {
                        data: true,
                        quantidade: true,
                    },
                });

                const mapaVendas = new Map(
                    vendas.map((venda) => [dateParaDataString(venda.data), venda.quantidade])
                );

                const resultado = datas.map((data) => {
                    const [, mes, dia] = data.split("-");

                    return {
                        data,
                        dia: `${Number(dia)}/${Number(mes)}`,
                        vendidos: mapaVendas.get(data) ?? 0,
                    };
                });

                return res.json({
                    ok: true,
                    vendas: resultado,
                });
            } catch (error) {
                capturarErro(error, "database", "buscar_vendas_ultimos_45_dias");

                logError("sales_history_fetch_failed", error, {
                    component: "database",
                    operation: "buscar_vendas_ultimos_45_dias",
                    status: 500,
                });

                return res.status(500).json({
                    ok: false,
                    erro: "Erro ao buscar vendas dos últimos 45 dias.",
                });
            }
        }
    );
}

export function registrarVenda(router: Router) {
    router.patch("/:id/vendido", exigirAdmin, async (req, res) => {
        const id = Number(req.params.id);

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                ok: false,
                erro: "ID inválido.",
            });
        }

        const usuario = res.locals.usuario;

        try {
            const limpezaImagens = await prisma.$transaction(async (tx) => {
                await bloquearVeiculo(tx, id);

                const veiculo = await tx.veiculo.findUnique({
                    where: {
                        id,
                    },

                    select: {
                        imagens: {
                            select: {
                                url: true,
                                objetoImagemId: true,
                            },
                        },
                    },
                });

                if (!veiculo) {
                    throw new ErroOperacaoVeiculo("Veículo não encontrado.", 404);
                }

                await tx.veiculo.delete({
                    where: { id },
                });

                await incrementarVendaDoDia(tx);

                await registrarAuditoria(
                    {
                        acao: AcaoAuditoria.VEICULO_VENDIDO,
                        resultado: ResultadoAuditoria.SUCESSO,
                        adminId: usuario.id,
                        veiculoId: id,
                    },
                    tx
                );

                return (await registrarImagensDesvinculadas(tx, veiculo.imagens, storageBase))
                    ? "pendente"
                    : "nao_necessaria";
            });

            if (limpezaImagens === "pendente") {
                logInfo("sold_vehicle_image_cleanup_pending", {
                    component: "storage",
                    operation: "remover_imagens_veiculo_vendido",
                });
            }

            return res.json({
                ok: true,
                mensagem: "Veículo vendido e removido com sucesso.",
                limpezaImagens,

                ...(limpezaImagens === "pendente"
                    ? {
                          aviso: "A venda foi concluída, mas a limpeza de imagens precisa de verificação.",
                      }
                    : {}),
            });
        } catch (error) {
            if (error instanceof ErroOperacaoVeiculo) {
                return responderErroOperacao(res, error);
            }

            capturarErro(error, "database", "marcar_veiculo_vendido");

            logError("vehicle_mark_sold_failed", error, {
                component: "database",
                operation: "marcar_veiculo_vendido",
                status: 500,
            });

            try {
                await registrarAuditoria({
                    acao: AcaoAuditoria.VEICULO_VENDIDO,
                    resultado: ResultadoAuditoria.FALHA,
                    adminId: usuario.id,
                    veiculoId: id,
                });
            } catch (erroAuditoria) {
                capturarErro(erroAuditoria, "audit", "registrar_falha_venda");

                logError("vehicle_sale_failure_audit_failed", error, {
                    component: "audit",
                    operation: "registrar_falha_venda",
                });
            }

            return res.status(500).json({
                ok: false,
                erro: "Erro ao remover o veículo vendido.",
            });
        }
    });
}
