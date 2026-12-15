import { createHash, randomUUID } from "node:crypto";
import type { Prisma, PrismaClient, TipoOperacaoVeiculo } from "../generated/prisma/client.js";
import { BUCKET_IMAGENS, classificarImagem, PREFIXO_IMAGENS } from "./caminhosImagens.js";

const HORA = 60 * 60_000;
const LEASE_UPLOAD = 5 * 60_000;
export const CARENCIA_LIMPEZA = HORA;

export class ErroOperacaoVeiculo extends Error {
    readonly status: number;

    constructor(mensagem: string, status = 409) {
        super(mensagem);
        this.status = status;
    }
}

type Operacao = {
    id: string;
    adminId: string;
    tipo: TipoOperacaoVeiculo;
    veiculoId: number | null;
};

function hash(valor: string | Buffer) {
    return createHash("sha256").update(valor).digest("hex");
}

export async function abrirOperacao(db: PrismaClient, entrada: Operacao, fotoIds: string[]) {
    return db.$transaction(async (tx) => {
        await tx.operacaoVeiculo.createMany({
            data: { ...entrada, fotosSelecionadas: fotoIds, expiraEm: new Date(Date.now() + 24 * HORA) },
            skipDuplicates: true,
        });
        const operacao = await bloquearOperacao(tx, entrada.id, entrada.adminId);
        if (operacao.tipo !== entrada.tipo || operacao.veiculoId !== entrada.veiculoId) {
            throw new ErroOperacaoVeiculo("Operação indisponível.", 404);
        }
        if (!operacao.hashConfirmacao) {
            exigirOperacaoAtiva(operacao);
            await tx.operacaoVeiculo.update({
                where: { id: entrada.id }, data: { fotosSelecionadas: fotoIds },
            });
            await tx.objetoImagem.updateMany({
                where: { operacaoId: entrada.id, fotoId: { notIn: fotoIds }, estado: { in: ["ENVIANDO", "PRONTO"] } },
                data: { estado: "DESCARTADO", limparApos: new Date(Date.now() + CARENCIA_LIMPEZA) },
            });
        }
        return operacao;
    });
}

export async function bloquearVeiculo(tx: Prisma.TransactionClient, id: number) {
    await tx.$queryRaw`SELECT "id" FROM "Veiculo" WHERE "id" = ${id} FOR UPDATE`;
}

async function bloquearOperacao(tx: Prisma.TransactionClient, id: string, adminId: string) {
    await tx.$queryRaw`SELECT "id" FROM "OperacaoVeiculo" WHERE "id" = ${id}::uuid FOR UPDATE`;
    const operacao = await tx.operacaoVeiculo.findUnique({ where: { id } });
    if (!operacao || operacao.adminId !== adminId) {
        throw new ErroOperacaoVeiculo("Operação indisponível.", 404);
    }
    return operacao;
}

export async function bloquearObjeto(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT "id" FROM "ObjetoImagem" WHERE "id" = ${id}::uuid FOR UPDATE`;
}

export function exigirOperacaoAtiva(operacao: { expiraEm: Date }) {
    if (operacao.expiraEm.getTime() <= Date.now()) {
        throw new ErroOperacaoVeiculo("A operação de imagens expirou. Inicie um novo envio.", 410);
    }
}

export async function reservarUpload(
    db: PrismaClient, id: string, adminId: string, fotoId: string, buffer: Buffer
) {
    const conteudoHash = hash(buffer);
    return db.$transaction(async (tx) => {
        const operacao = await bloquearOperacao(tx, id, adminId);
        if (operacao.hashConfirmacao) throw new ErroOperacaoVeiculo("Operação já concluída.");
        exigirOperacaoAtiva(operacao);
        if (!operacao.fotosSelecionadas.includes(fotoId)) {
            throw new ErroOperacaoVeiculo("Fotografia fora da seleção atual.");
        }

        const outroConteudo = await tx.objetoImagem.findFirst({
            where: { operacaoId: id, fotoId, conteudoHash: { not: conteudoHash } },
            select: { id: true },
        });
        if (outroConteudo) {
            throw new ErroOperacaoVeiculo("O identificador já pertence a outra fotografia.");
        }
        const anterior = await tx.objetoImagem.findFirst({
            where: { operacaoId: id, fotoId, estado: { in: ["ENVIANDO", "PRONTO"] } },
        });
        const agora = Date.now();
        if (anterior) {
            if (anterior.estado === "PRONTO") return { objeto: anterior, pronto: true };
            if ((anterior.leaseAte?.getTime() ?? 0) > agora) {
                throw new ErroOperacaoVeiculo("Fotografia em processamento. Tente novamente em instantes.");
            }
            await tx.objetoImagem.updateMany({
                where: { id: anterior.id, estado: "ENVIANDO" },
                data: { estado: "DESCARTADO", limparApos: new Date(agora + CARENCIA_LIMPEZA) },
            });
        }
        const objetoId = randomUUID();
        const objeto = await tx.objetoImagem.create({
            data: {
                id: objetoId,
                operacaoId: id,
                fotoId,
                bucket: BUCKET_IMAGENS,
                caminho: `${PREFIXO_IMAGENS}${objetoId}.webp`,
                conteudoHash,
                leaseAte: new Date(agora + LEASE_UPLOAD),
                limparApos: new Date(operacao.expiraEm.getTime() + CARENCIA_LIMPEZA),
            },
        });
        return { objeto, pronto: false };
    });
}

export async function concluirUpload(
    db: PrismaClient, objetoId: string, operacaoId: string, adminId: string,
    auditar: (tx: Prisma.TransactionClient) => Promise<unknown>
) {
    await db.$transaction(async (tx) => {
        const operacao = await bloquearOperacao(tx, operacaoId, adminId);
        exigirOperacaoAtiva(operacao);
        if (operacao.hashConfirmacao) throw new ErroOperacaoVeiculo("Operação já concluída.");
        const atualizado = await tx.objetoImagem.updateMany({
            where: { id: objetoId, estado: "ENVIANDO", leaseAte: { gt: new Date() } },
            data: { estado: "PRONTO", leaseAte: null },
        });
        if (!atualizado.count) throw new ErroOperacaoVeiculo("Envio expirado. Tente novamente.");
        await auditar(tx);
    });
}

export async function confirmarOperacao(
    db: PrismaClient, entrada: Operacao, payload: object,
    confirmar: (tx: Prisma.TransactionClient) => Promise<object>
) {
    const hashConfirmacao = hash(JSON.stringify(payload));
    return db.$transaction(async (tx) => {
        const operacao = await bloquearOperacao(tx, entrada.id, entrada.adminId);
        if (operacao.tipo !== entrada.tipo || operacao.veiculoId !== entrada.veiculoId) {
            throw new ErroOperacaoVeiculo("Operação incompatível com o veículo.");
        }
        if (operacao.hashConfirmacao) {
            if (operacao.hashConfirmacao !== hashConfirmacao) {
                throw new ErroOperacaoVeiculo("Esta operação já foi confirmada com outros dados.");
            }
            return operacao.resposta;
        }
        exigirOperacaoAtiva(operacao);
        const resposta = JSON.parse(JSON.stringify(await confirmar(tx))) as Prisma.InputJsonObject;
        await tx.operacaoVeiculo.update({
            where: { id: operacao.id }, data: { hashConfirmacao, resposta },
        });
        await tx.objetoImagem.updateMany({
            where: { operacaoId: operacao.id, estado: "PRONTO" },
            data: { estado: "DESCARTADO", limparApos: new Date(Date.now() + CARENCIA_LIMPEZA) },
        });
        return resposta;
    });
}

export async function associarUploads(
    tx: Prisma.TransactionClient, operacaoId: string, urls: string[], storageBase: string
) {
    const caminhos = new Map<string, string>();
    for (const url of urls) {
        const objeto = classificarImagem(url, storageBase);
        if (objeto.tipo !== "gerenciada" || caminhos.has(objeto.caminho)) {
            throw new ErroOperacaoVeiculo("Fotografia inválida ou duplicada.", 400);
        }
        caminhos.set(objeto.caminho, url);
    }
    const idsPorUrl = new Map<string, string>();
    for (const [caminho, url] of [...caminhos].sort(([a], [b]) => a.localeCompare(b))) {
        const objeto = await tx.objetoImagem.findUnique({
            where: { bucket_caminho: { bucket: BUCKET_IMAGENS, caminho } },
        });
        if (!objeto || objeto.operacaoId !== operacaoId) {
            throw new ErroOperacaoVeiculo("A fotografia não pertence a esta operação.", 400);
        }
        const atualizado = await tx.objetoImagem.updateMany({
            where: { id: objeto.id, estado: "PRONTO" },
            data: { estado: "ASSOCIADO", limparApos: null },
        });
        if (!atualizado.count) throw new ErroOperacaoVeiculo("A fotografia não está disponível.");
        idsPorUrl.set(url, objeto.id);
    }
    return idsPorUrl;
}

export async function registrarImagensDesvinculadas(
    tx: Prisma.TransactionClient,
    imagens: { url: string; objetoImagemId: string | null }[],
    storageBase: string
) {
    let pendente = imagens.some(({ url, objetoImagemId }) =>
        !objetoImagemId && classificarImagem(url, storageBase).tipo !== "externa"
    );
    const ids = [...new Set(imagens.flatMap(({ objetoImagemId }) => objetoImagemId ? [objetoImagemId] : []))];
    for (const id of ids.sort()) {
        await bloquearObjeto(tx, id);
        const atualizado = await tx.objetoImagem.updateMany({
            where: { id, estado: "ASSOCIADO", imagens: { none: {} } },
            data: { estado: "DESCARTADO", limparApos: new Date(Date.now() + CARENCIA_LIMPEZA) },
        });
        pendente ||= atualizado.count > 0;
    }
    return pendente;
}
