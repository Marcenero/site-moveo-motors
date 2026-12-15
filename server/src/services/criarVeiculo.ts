import { AcaoAuditoria, ResultadoAuditoria } from "../generated/prisma/enums.js";
import type { Prisma, PrismaClient } from "../generated/prisma/client.js";
import type { registrarAuditoria } from "./audit.js";

export async function criarVeiculoComAuditoria(
    prisma: PrismaClient,
    registrar: typeof registrarAuditoria,
    dados: Prisma.VeiculoCreateInput,
    adminId: string
) {
    return prisma.$transaction((tx) => criarVeiculoNaTransacao(tx, registrar, dados, adminId));
}

export async function criarVeiculoNaTransacao(
    tx: Prisma.TransactionClient,
    registrar: typeof registrarAuditoria,
    dados: Prisma.VeiculoCreateInput,
    adminId: string
) {
    const veiculo = await tx.veiculo.create({
        data: dados,
        include: {
            imagens: {
                orderBy: [{ ordem: "asc" }, { id: "asc" }],
                select: { id: true, url: true, ordem: true, veiculoId: true },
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
}
