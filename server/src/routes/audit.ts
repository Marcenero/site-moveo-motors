import { Router } from "express";

import { exigirAdmin } from "../middlewares/exigirAdmin.js";

import { capturarErro } from "../services/monitoring.js";

import { logError } from "../services/logger.js";

import { prisma } from "../services/prisma.js";

const router = Router();

/* Buscar logs de auditoria */
router.get("/", exigirAdmin, async (req, res) => {
    const pagina = Number(req.query.pagina ?? 1);

    const limite = Number(req.query.limite ?? 25);

    if (
        !Number.isInteger(pagina) ||
        pagina <= 0 ||
        !Number.isInteger(limite) ||
        limite <= 0 ||
        limite > 100
    ) {
        return res.status(400).json({
            ok: false,
            erro: "Parâmetros de paginação inválidos.",
        });
    }

    try {
        const skip = (pagina - 1) * limite;

        const [logs, total] = await prisma.$transaction([
            prisma.logAuditoria.findMany({
                orderBy: {
                    createdAt: "desc",
                },
                skip,
                take: limite,
            }),

            prisma.logAuditoria.count(),
        ]);

        const logsSerializados = logs.map((log) => ({
            ...log,

            id: log.id.toString(),
        }));

        return res.json({
            ok: true,
            logs: logsSerializados,
            paginacao: {
                pagina,
                limite,
                total,
                totalPaginas: Math.ceil(total / limite),
            },
        });
    } catch (error) {
        capturarErro(error, "audit", "buscar_logs");

        logError("audit_log_fetch_failed", error, {
            component: "audit",
            operation: "buscar_logs",
            status: 500,
        });

        return res.status(500).json({
            ok: false,
            erro: "Erro ao buscar logs de auditoria.",
        });
    }
});

export default router;
