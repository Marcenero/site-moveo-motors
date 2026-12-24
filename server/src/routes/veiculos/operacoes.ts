// Responsável pela abertura e consulta de operações administrativas
import type { Router } from "express";

import { exigirAdmin } from "../../middlewares/exigirAdmin.js";
import { abrirOperacaoSchema } from "../../schemas/operacaoVeiculo.js";

import { prisma } from "../../services/prisma.js";
import { storageImagens } from "../../services/storageImagens.js";

import {
    abrirOperacao,
    ErroOperacaoVeiculo,
    exigirOperacaoAtiva,
} from "../../services/operacoesVeiculo.js";

import { capturarErro } from "../../services/monitoring.js";

import { lerUuid, responderErroOperacao } from "./auxiliares.js";

export function registrarOperacoes(router: Router) {
    router.post("/operacoes", exigirAdmin, async (req, res) => {
        const entrada = abrirOperacaoSchema.safeParse(req.body);

        if (!entrada.success) {
            return res.status(400).json({
                ok: false,
                erro: "Operação inválida.",
            });
        }

        try {
            const { id, tipo } = entrada.data;

            const operacao = await abrirOperacao(
                prisma,

                {
                    id,
                    tipo,
                    adminId: res.locals.usuario.id,

                    veiculoId: tipo === "EDICAO" ? entrada.data.veiculoId : null,
                },

                entrada.data.fotoIds
            );

            if (!operacao.hashConfirmacao) {
                exigirOperacaoAtiva(operacao);
            }

            const objetos = operacao.hashConfirmacao
                ? []
                : await prisma.objetoImagem.findMany({
                      where: {
                          operacaoId: id,
                          estado: "PRONTO",
                      },

                      select: {
                          fotoId: true,
                          caminho: true,
                      },
                  });

            return res.json({
                ok: true,
                id,
                expiraEm: operacao.expiraEm,
                resposta: operacao.resposta,

                fotos: objetos.map(({ fotoId, caminho }) => ({
                    fotoId,
                    url: storageImagens.getPublicUrl(caminho).data.publicUrl,
                })),
            });
        } catch (erro) {
            if (erro instanceof ErroOperacaoVeiculo) {
                return responderErroOperacao(res, erro);
            }

            capturarErro(erro, "database", "abrir_operacao_veiculo");

            return res.status(500).json({
                ok: false,
                erro: "Não foi possível iniciar a operação.",
            });
        }
    });

    router.get(
        "/operacoes/:operacaoId",
        exigirAdmin,

        async (req, res) => {
            try {
                const id = lerUuid(req.params.operacaoId);

                const operacao = await prisma.operacaoVeiculo.findFirst({
                    where: {
                        id,
                        adminId: res.locals.usuario.id,
                    },

                    select: {
                        expiraEm: true,
                        resposta: true,
                        hashConfirmacao: true,

                        objetos: {
                            where: {
                                estado: "PRONTO",
                            },

                            select: {
                                fotoId: true,
                                caminho: true,
                            },
                        },
                    },
                });

                if (!operacao) {
                    throw new ErroOperacaoVeiculo("Operação indisponível.", 404);
                }

                if (!operacao.hashConfirmacao) {
                    exigirOperacaoAtiva(operacao);
                }

                return res.json({
                    ok: true,
                    id,
                    expiraEm: operacao.expiraEm,
                    resposta: operacao.resposta,

                    fotos: operacao.objetos.map(({ fotoId, caminho }) => ({
                        fotoId,
                        url: storageImagens.getPublicUrl(caminho).data.publicUrl,
                    })),
                });
            } catch (erro) {
                if (erro instanceof ErroOperacaoVeiculo) {
                    return responderErroOperacao(res, erro);
                }

                capturarErro(erro, "database", "consultar_operacao_veiculo");

                return res.status(500).json({
                    ok: false,
                    erro: "Não foi possível consultar a operação.",
                });
            }
        }
    );
}
