import type { Prisma, PrismaClient } from "../generated/prisma/client.js";
import {
    BUCKET_IMAGENS, caminhoGerenciado, caminhoLegado, classificarImagem, confirmarRemocoes,
} from "./caminhosImagens.js";
import { bloquearObjeto } from "./operacoesVeiculo.js";

const MINUTO = 60_000;

function elegiveis(agora: Date): Prisma.ObjetoImagemWhereInput {
    return {
        bucket: BUCKET_IMAGENS,
        limparApos: { lte: agora },
        imagens: { none: {} },
        OR: [
            { estado: { in: ["DESCARTADO", "EXCLUINDO", "EXCLUIDO"] } },
            {
                estado: { in: ["PRONTO", "ENVIANDO"] },
                operacao: { expiraEm: { lte: agora } },
                AND: [{ OR: [{ leaseAte: null }, { leaseAte: { lte: agora } }] }],
            },
        ],
    };
}

type StorageLimpeza = {
    remove(caminhos: string[]): PromiseLike<{ data: unknown; error: unknown }>;
    exists(caminho: string): PromiseLike<{ data: boolean; error: unknown }>;
};

type StorageInventario = {
    list(pasta: string, opcoes: {
        limit: number; offset: number; sortBy: { column: "name"; order: "asc" };
    }): PromiseLike<{ data: { name: string; created_at?: string | null }[] | null; error: unknown }>;
};

export async function relatarLegado(
    db: PrismaClient, storage: StorageInventario, storageBase: string
) {
    const imagens = await db.imagemVeiculo.findMany({ select: { url: true } });
    const utilizados = new Set<string>();
    let referenciasIncertas = 0;
    for (const { url } of imagens) {
        const referencia = classificarImagem(url, storageBase);
        if (referencia.tipo === "legada") utilizados.add(referencia.caminho);
        if (referencia.tipo === "incerta") referenciasIncertas++;
    }
    // Uma URL incerta pode ser alias de um caminho legado; o inventário fica conservador.
    if (referenciasIncertas) return { modo: "inventario-legado", referenciasIncertas, candidatos: [] };
    const candidatos: string[] = [];
    const limite = 100;
    for (let offset = 0; ; offset += limite) {
        const { data, error } = await storage.list("veiculos", {
            limit: limite, offset, sortBy: { column: "name", order: "asc" },
        });
        if (error || !data) throw new Error("Inventário indisponível.");
        for (const { name, created_at } of data) {
            const caminho = `veiculos/${name}`;
            if (
                caminhoLegado(caminho) && !utilizados.has(caminho) && created_at &&
                Date.parse(created_at) < Date.now() - 24 * 60 * MINUTO
            ) candidatos.push(caminho);
        }
        if (data.length < limite) break;
    }
    return { modo: "inventario-legado", referenciasIncertas, candidatos };
}

export async function removerObjetoConfirmado(storage: StorageLimpeza, caminho: string) {
    try {
        const resultado = await storage.remove([caminho]);
        if (!resultado.error && confirmarRemocoes(resultado.data, [caminho])) return true;
    } catch {
        // O resultado do DELETE pode ter sido perdido.
    }
    const consulta = await storage.exists(caminho);
    if (consulta.data !== false) return false;
    const erro = consulta.error;
    return !erro || (typeof erro === "object" && "status" in erro && erro.status === 404);
}

export async function reconciliarImagens(
    db: PrismaClient, storage: StorageLimpeza, executar = false, limite = 50
) {
    const candidatos = await db.objetoImagem.findMany({
        where: elegiveis(new Date()),
        orderBy: [{ limparApos: "asc" }, { id: "asc" }],
        take: limite,
        select: { id: true, caminho: true, estado: true, limparApos: true, tentativas: true, ultimaFalha: true },
    });
    if (!executar) return { modo: "relatorio", candidatos };

    let confirmados = 0;
    let pendentes = 0;
    for (const candidato of candidatos) {
        if (!caminhoGerenciado(candidato.caminho)) continue;
        const reserva = await db.$transaction(async (tx) => {
            await bloquearObjeto(tx, candidato.id);
            const agora = new Date();
            const objeto = await tx.objetoImagem.findFirst({
                where: { id: candidato.id, ...elegiveis(agora) },
            });
            if (!objeto || !caminhoGerenciado(objeto.caminho)) return null;
            return tx.objetoImagem.update({
                where: { id: objeto.id },
                data: {
                    estado: "EXCLUINDO",
                    limparApos: new Date(agora.getTime() + 5 * MINUTO),
                    tentativas: { increment: 1 },
                    verificacaoFinal: objeto.verificacaoFinal || objeto.estado === "EXCLUIDO",
                },
            });
        });
        if (!reserva) continue;

        let confirmado = false;
        try {
            confirmado = await removerObjetoConfirmado(storage, reserva.caminho);
        } catch {
            // Erros de rede ou autorização mantêm a limpeza pendente.
        }
        const proximaTentativa = new Date(
            Date.now() + Math.min(2 ** Math.min(reserva.tentativas, 10), 360) * MINUTO
        );
        const atualizado = await db.objetoImagem.updateMany({
            where: { id: reserva.id, estado: "EXCLUINDO", tentativas: reserva.tentativas },
            data: confirmado ? {
                estado: "EXCLUIDO",
                limparApos: reserva.verificacaoFinal ? null : new Date(Date.now() + 24 * 60 * MINUTO),
                ultimaFalha: null,
            } : {
                limparApos: proximaTentativa,
                ultimaFalha: "Remoção ou ausência do objeto não confirmada.",
            },
        });
        if (atualizado.count && confirmado) confirmados++;
        if (atualizado.count && !confirmado) pendentes++;
    }
    return { modo: "execucao", candidatos: candidatos.length, confirmados, pendentes };
}
