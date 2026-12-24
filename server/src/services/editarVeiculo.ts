// Lógica transacional de edição do veículo
import type { Prisma } from "../generated/prisma/client.js";
import { AcaoAuditoria, ResultadoAuditoria } from "../generated/prisma/enums.js";

import type { z } from "zod";
import type { atualizarVeiculoSchema } from "../schemas/veiculo.js";
import type { registrarAuditoria as registrarAuditoriaOriginal } from "./audit.js";

import {
    associarUploads,
    bloquearVeiculo,
    ErroOperacaoVeiculo,
    registrarImagensDesvinculadas,
} from "./operacoesVeiculo.js";

function imagemPublica(imagem: { id: number; ordem: number; url: string; veiculoId: number }) {
    const { id, ordem, url, veiculoId } = imagem;

    return { id, ordem, url, veiculoId };
}

type EntradaEdicao = {
    id: number;
    operacaoId: string;
    adminId: string;
    storageBase: string;
    entrada: z.infer<typeof atualizarVeiculoSchema>;
};

export async function editarVeiculoNaTransacao(
    tx: Prisma.TransactionClient,
    registrarAuditoria: typeof registrarAuditoriaOriginal,
    { id, operacaoId, adminId, storageBase, entrada }: EntradaEdicao
) {
    const { imagens: imagensEdicao, ...dados } = entrada;

    await bloquearVeiculo(tx, id);

    const existente = await tx.veiculo.findUnique({
        where: { id },

        include: {
            imagens: {
                orderBy: [{ ordem: "asc" }, { id: "asc" }],
            },
        },
    });

    if (!existente) {
        throw new ErroOperacaoVeiculo("Veículo não encontrado.", 404);
    }

    const dadosAtualizacao: Prisma.VeiculoUpdateInput = {};

    const camposAlterados: string[] = [];

    // Nome
    if (dados.nome !== undefined && dados.nome !== existente.nome) {
        dadosAtualizacao.nome = dados.nome;

        camposAlterados.push("nome");
    }

    // Quilometragem
    if (dados.km !== undefined && dados.km !== existente.km) {
        dadosAtualizacao.km = dados.km;

        camposAlterados.push("km");
    }

    // Cor
    if (dados.cor !== undefined && dados.cor !== existente.cor) {
        dadosAtualizacao.cor = dados.cor;

        camposAlterados.push("cor");
    }

    // Final da placa
    if (dados.final_placa !== undefined && dados.final_placa !== existente.final_placa) {
        dadosAtualizacao.final_placa = dados.final_placa;

        camposAlterados.push("final_placa");
    }

    // Estado do IPVA
    if (dados.estado_ipva !== undefined && dados.estado_ipva !== existente.estado_ipva) {
        dadosAtualizacao.estado_ipva = dados.estado_ipva;

        camposAlterados.push("estado_ipva");
    }

    // Preço
    if (dados.preco !== undefined && dados.preco !== existente.preco) {
        dadosAtualizacao.preco = dados.preco;

        camposAlterados.push("preco");
    }

    // Ano
    if (dados.ano !== undefined && dados.ano !== existente.ano) {
        dadosAtualizacao.ano = dados.ano;

        camposAlterados.push("ano");
    }

    // Câmbio
    if (dados.cambio !== undefined && dados.cambio !== existente.cambio) {
        dadosAtualizacao.cambio = dados.cambio;

        camposAlterados.push("cambio");
    }

    // Motor
    if (dados.motor !== undefined && dados.motor !== existente.motor) {
        dadosAtualizacao.motor = dados.motor;

        camposAlterados.push("motor");
    }

    // Combustível
    if (dados.combustivel !== undefined && dados.combustivel !== existente.combustivel) {
        dadosAtualizacao.combustivel = dados.combustivel;

        camposAlterados.push("combustivel");
    }

    // Descrição
    if (dados.descricao !== undefined && dados.descricao !== existente.descricao) {
        dadosAtualizacao.descricao = dados.descricao;

        camposAlterados.push("descricao");
    }

    // Outras informações
    if (
        dados.outras_infos !== undefined &&
        JSON.stringify(dados.outras_infos) !== JSON.stringify(existente.outras_infos)
    ) {
        dadosAtualizacao.outras_infos = dados.outras_infos;

        camposAlterados.push("outras_infos");
    }

    // Validação das alterações nas imagens
    let houveMudancaImagens = false;

    const idsMantidos: number[] = [];
    const urlsNovas: string[] = [];

    if (imagensEdicao !== undefined) {
        for (const imagem of imagensEdicao) {
            if ("id" in imagem) {
                idsMantidos.push(imagem.id);
            } else {
                urlsNovas.push(imagem.url);
            }
        }

        // Não permitir imagens duplicadas
        if (
            new Set(idsMantidos).size !== idsMantidos.length ||
            new Set(urlsNovas).size !== urlsNovas.length
        ) {
            throw new ErroOperacaoVeiculo("Existem fotografias duplicadas na edição.", 400);
        }

        // Validar propriedade das imagens existentes
        const idsAtuais = new Set(existente.imagens.map((imagem) => imagem.id));

        if (idsMantidos.some((imagemId) => !idsAtuais.has(imagemId))) {
            throw new ErroOperacaoVeiculo("Uma das fotografias não pertence a este veículo.", 400);
        }

        // Comparar também a ordem
        const listaAtual = existente.imagens.map((imagem) => ({
            id: imagem.id,
        }));

        houveMudancaImagens = JSON.stringify(imagensEdicao) !== JSON.stringify(listaAtual);

        if (houveMudancaImagens) {
            camposAlterados.push("imagens");
        }
    }

    if (camposAlterados.length === 0) {
        const { imagens, ...veiculo } = existente;

        return {
            ok: true,

            mensagem: "Nenhuma alteração foi realizada.",

            veiculo: {
                ...veiculo,
                imagens: imagens.map(imagemPublica),
            },
        };
    }

    // Atualizar os dados comuns do veículo
    if (Object.keys(dadosAtualizacao).length > 0) {
        await tx.veiculo.update({
            where: { id },
            data: dadosAtualizacao,
        });
    }

    // Sincronizar as fotografias
    let imagensRemovidas: typeof existente.imagens = [];

    if (imagensEdicao !== undefined && houveMudancaImagens) {
        const conjuntoMantidos = new Set(idsMantidos);

        // Identificar arquivos removidos
        imagensRemovidas = existente.imagens.filter((imagem) => !conjuntoMantidos.has(imagem.id));

        const objetos = await associarUploads(tx, operacaoId, urlsNovas, storageBase);

        // Remover somente registros não preservados
        await tx.imagemVeiculo.deleteMany({
            where: {
                veiculoId: id,

                ...(idsMantidos.length > 0
                    ? {
                          id: {
                              notIn: idsMantidos,
                          },
                      }
                    : {}),
            },
        });

        // Atualizar ordem e inserir novos registros
        for (const [ordem, imagem] of imagensEdicao.entries()) {
            if ("id" in imagem) {
                // Fotografia já cadastrada: atualizar sua ordem
                await tx.imagemVeiculo.update({
                    where: {
                        id: imagem.id,
                    },

                    data: {
                        ordem,
                    },
                });
            } else {
                // Nova fotografia: criar o registro
                await tx.imagemVeiculo.create({
                    data: {
                        veiculoId: id,
                        url: imagem.url,
                        ordem,
                        objetoImagemId: objetos.get(imagem.url)!,
                    },
                });
            }
        }
    }

    // Atualiza os campos que mudaram
    const atualizado = await tx.veiculo.findUniqueOrThrow({
        where: { id },

        include: {
            imagens: {
                orderBy: [{ ordem: "asc" }, { id: "asc" }],
            },
        },
    });

    await registrarAuditoria(
        {
            acao: AcaoAuditoria.VEICULO_ATUALIZADO,
            resultado: ResultadoAuditoria.SUCESSO,
            adminId,
            veiculoId: id,
            detalhes: { camposAlterados },
        },
        tx
    );

    const pendente = await registrarImagensDesvinculadas(tx, imagensRemovidas, storageBase);

    const { imagens, ...veiculo } = atualizado;

    return {
        ok: true,

        mensagem: "Veículo atualizado com sucesso.",

        veiculo: {
            ...veiculo,
            imagens: imagens.map(imagemPublica),
        },

        ...(pendente
            ? {
                  aviso: "O veículo foi atualizado. A limpeza das fotografias removidas está pendente.",
              }
            : {}),
    };
}
