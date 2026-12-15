import { AcaoAuditoria, ResultadoAuditoria } from "../generated/prisma/enums.js";
import type { Prisma, PrismaClient } from "../generated/prisma/client.js";
import type { registrarAuditoria } from "./audit.js";

export async function criarVeiculoComAuditoria(
    prisma: PrismaClient,
    registrar: typeof registrarAuditoria,
    dados: Prisma.VeiculoCreateInput,
    adminId: string
) {
    return prisma.$transaction(async (tx) => {
        const veiculo = await tx.veiculo.create({
            data: dados,
            include: {
                imagens: {
                    orderBy: [{ ordem: "asc" }, { id: "asc" }],
                },
            },
        });

        await registrar(
            {
                acao: AcaoAuditoria.VEICULO_CRIADO,
                resultado: ResultadoAuditoria.SUCESSO,
                adminId,
                veiculoId: veiculo.id,
            },
            tx
        );

        return veiculo;
    });
}
