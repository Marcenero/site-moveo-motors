import type { Router } from "express";
import * as Sentry from "@sentry/node";

import { AcaoAuditoria, ResultadoAuditoria } from "../../generated/prisma/enums.js";

import { exigirAdmin } from "../../middlewares/exigirAdmin.js";
import { criarLimiteUpload } from "../../middlewares/limitesRequisicao.js";
import { receberUmaImagem } from "../../middlewares/uploadImagens.js";

import { prisma } from "../../services/prisma.js";
import { registrarAuditoria } from "../../services/audit.js";
import { storageImagens } from "../../services/storageImagens.js";

import {
    reservarUpload,
    concluirUpload,
    CARENCIA_LIMPEZA,
    ErroOperacaoVeiculo,
} from "../../services/operacoesVeiculo.js";

import { processarImagemVeiculo } from "../../services/processarImagemVeiculo.js";
import { capturarErro } from "../../services/monitoring.js";
import { logError } from "../../services/logger.js";

import { lerUuid, responderErroOperacao } from "./auxiliares.js";

export function registrarUpload(router: Router) {
    const limiteUpload = criarLimiteUpload(() => Sentry.metrics.count("upload.rate_limited", 1));

    router.post(
        "/upload-imagens",
        exigirAdmin,
        limiteUpload,
        receberUmaImagem,

        async (req, res) => {
            const adminId = res.locals.usuario.id;

            let objetoId: string | undefined;

            try {
                const operacaoId = lerUuid(req.header("x-operacao-id"));
                const fotoId = lerUuid(req.header("x-foto-id"));

                const arquivo = (req.files as Express.Multer.File[] | undefined)?.[0];

                if (!arquivo) {
                    throw new ErroOperacaoVeiculo("Nenhuma fotografia enviada.", 400);
                }

                const { objeto, pronto } = await reservarUpload(
                    prisma,
                    operacaoId,
                    adminId,
                    fotoId,
                    arquivo.buffer
                );

                const url = storageImagens.getPublicUrl(objeto.caminho).data.publicUrl;

                if (pronto) {
                    return res.json({
                        ok: true,
                        urls: [url],
                    });
                }

                objetoId = objeto.id;

                const imagem = await processarImagemVeiculo(arquivo);

                const { error } = await storageImagens.upload(
                    objeto.caminho,

                    imagem,

                    {
                        cacheControl: "31536000",
                        upsert: false,
                        contentType: "image/webp",
                    }
                );

                if (error) {
                    throw error;
                }

                await concluirUpload(
                    prisma,
                    objeto.id,
                    operacaoId,
                    adminId,

                    (tx) =>
                        registrarAuditoria(
                            {
                                acao: AcaoAuditoria.IMAGENS_UPLOAD,
                                resultado: ResultadoAuditoria.SUCESSO,
                                adminId,
                                detalhes: {
                                    quantidadeImagens: 1,
                                },
                            },
                            tx
                        )
                );

                Sentry.metrics.count("upload.success", 1, {
                    attributes: {
                        component: "upload",
                    },
                });

                return res.json({
                    ok: true,
                    urls: [url],
                });
            } catch (erro) {
                if (objetoId) {
                    try {
                        await prisma.objetoImagem.updateMany({
                            where: {
                                id: objetoId,
                                estado: "ENVIANDO",
                            },

                            data: {
                                estado: "DESCARTADO",

                                limparApos: new Date(Date.now() + CARENCIA_LIMPEZA),

                                ultimaFalha: "Envio não confirmado.",
                            },
                        });
                    } catch (erroRegistro) {
                        capturarErro(erroRegistro, "database", "registrar_upload_pendente");
                    }
                }

                if (erro instanceof ErroOperacaoVeiculo && !objetoId) {
                    return responderErroOperacao(res, erro);
                }

                capturarErro(erro, "upload", "upload_imagens");

                Sentry.metrics.count("upload.failure", 1, {
                    attributes: {
                        component: "upload",
                    },
                });

                logError("image_upload_failed", erro, {
                    component: "upload",
                    operation: "upload_imagens",
                    status: 500,
                });

                try {
                    await registrarAuditoria({
                        acao: AcaoAuditoria.IMAGENS_UPLOAD,
                        resultado: ResultadoAuditoria.FALHA,
                        adminId,

                        detalhes: {
                            motivo: "ERRO_UPLOAD",
                        },
                    });
                } catch (erroAuditoria) {
                    capturarErro(erroAuditoria, "audit", "registrar_falha_upload");
                }

                if (erro instanceof ErroOperacaoVeiculo) {
                    return responderErroOperacao(res, erro);
                }

                return res.status(500).json({
                    ok: false,
                    erro: "Não foi possível enviar a fotografia. Tente novamente.",
                });
            }
        }
    );
}
