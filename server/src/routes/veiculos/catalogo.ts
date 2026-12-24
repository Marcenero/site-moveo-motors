// Endpoints públicos de listagem e consulta de veículos
import type { Router } from "express";

import { prisma } from "../../services/prisma.js";
import { capturarErro } from "../../services/monitoring.js";
import { logError } from "../../services/logger.js";

export function registrarListagem(router: Router) {
    router.get("/", async (req, res) => {
        try {
            const veiculos = await prisma.veiculo.findMany({
                include: {
                    imagens: {
                        orderBy: [{ ordem: "asc" }, { id: "asc" }],

                        select: {
                            id: true,
                            url: true,
                            veiculoId: true,
                        },
                    },
                },
            });

            return res.json({
                ok: true,
                total: veiculos.length,
                veiculos,
            });
        } catch (error) {
            capturarErro(error, "database", "buscar_veiculos");

            logError("vehicle_list_failed", error, {
                component: "database",
                operation: "buscar_veiculos",
                status: 500,
            });

            return res.status(500).json({
                ok: false,
                erro: "Erro ao buscar veículos.",
            });
        }
    });
}

export function registrarDetalhe(router: Router) {
    router.get("/:id", async (req, res) => {
        const id = Number(req.params.id);

        if (Number.isNaN(id)) {
            return res.status(400).json({
                ok: false,
                erro: "ID inválido.",
            });
        }

        try {
            const veiculo = await prisma.veiculo.findUnique({
                where: {
                    id,
                },

                include: {
                    imagens: {
                        orderBy: [{ ordem: "asc" }, { id: "asc" }],

                        select: {
                            id: true,
                            url: true,
                        },
                    },
                },
            });

            if (!veiculo) {
                return res.status(404).json({
                    ok: false,
                    erro: "Veículo não encontrado.",
                });
            }

            return res.json({
                ok: true,
                veiculo,
            });
        } catch (error) {
            capturarErro(error, "database", "buscar_veiculo_por_id");

            logError("vehicle_fetch_failed", error, {
                component: "database",
                operation: "buscar_veiculo_por_id",
                status: 500,
            });

            return res.status(500).json({
                ok: false,
                erro: "Erro ao buscar veículo.",
            });
        }
    });
}
