import { Router, type Response } from "express";
import * as Sentry from "@sentry/node";

import { supabase } from "../services/supabase.js";

import { AcaoAuditoria, ResultadoAuditoria } from "../generated/prisma/enums.js";
import type { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../services/prisma.js";

import { registrarAuditoria } from "../services/audit.js";
import { criarVeiculoNaTransacao } from "../services/criarVeiculo.js";
import { BUCKET_IMAGENS } from "../services/caminhosImagens.js";
import {
    abrirOperacao,
    associarUploads,
    bloquearVeiculo,
    CARENCIA_LIMPEZA,
    concluirUpload,
    confirmarOperacao,
    ErroOperacaoVeiculo,
    exigirOperacaoAtiva,
    registrarImagensDesvinculadas,
    reservarUpload,
} from "../services/operacoesVeiculo.js";
import { capturarErro } from "../services/monitoring.js";
import { logError, logInfo } from "../services/logger.js";

import sharp, { type Metadata } from "sharp";

import { exigirAdmin } from "../middlewares/exigirAdmin.js";
import { receberUmaImagem } from "../middlewares/uploadImagens.js";

import { criarLimiteUpload } from "../middlewares/limitesRequisicao.js";

import { FORMATOS_IMAGEM } from "../schemas/limitesImagens.js";
import { abrirOperacaoSchema, uuidOperacao } from "../schemas/operacaoVeiculo.js";
import {
    atualizarVeiculoSchema,
    criarVeiculoSchema,
    formatarErrosZod,
    idVeiculoSchema,
} from "../schemas/veiculo.js";

const router = Router();

const MAX_IMAGE_WIDTH = 8000;
const MAX_IMAGE_HEIGHT = 8000;
const MAX_IMAGE_PIXELS = 40_000_000;

function imagemPublica(imagem: { id: number; ordem: number; url: string; veiculoId: number }) {
    const { id, ordem, url, veiculoId } = imagem;
    return { id, ordem, url, veiculoId };
}

const storageImagens = supabase.storage.from(BUCKET_IMAGENS);
const storageBase = storageImagens.getPublicUrl("").data.publicUrl;

function lerUuid(valor: unknown) {
    const resultado = uuidOperacao.safeParse(valor);
    if (!resultado.success)
        throw new ErroOperacaoVeiculo("Identificador de operação ou fotografia inválido.", 400);
    return resultado.data;
}

function responderErroOperacao(res: Response, erro: ErroOperacaoVeiculo) {
    return res.status(erro.status).json({ ok: false, erro: erro.message });
}

/* Funções auxiliares para a rota de informações da tabela */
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

async function validarImagem(arquivo: Express.Multer.File) {
    let metadata: Metadata;

    try {
        metadata = await sharp(arquivo.buffer, {
            limitInputPixels: MAX_IMAGE_PIXELS,
        }).metadata();
    } catch {
        throw new ErroOperacaoVeiculo(
            "A imagem está corrompida ou possui dimensões inválidas.",
            400
        );
    }

    const { width, height, format } = metadata;

    if (!width || !height || !format) {
        throw new ErroOperacaoVeiculo("Não foi possível identificar as dimensões da imagem.", 400);
    }

    if (!FORMATOS_IMAGEM.includes(format)) {
        throw new ErroOperacaoVeiculo(
            "Formato real da imagem não permitido. Utilize JPEG, PNG ou WebP.",
            400
        );
    }

    if (width > MAX_IMAGE_WIDTH || height > MAX_IMAGE_HEIGHT) {
        throw new ErroOperacaoVeiculo(
            `A imagem excede a resolução máxima de ${MAX_IMAGE_WIDTH}x${MAX_IMAGE_HEIGHT}px.`,
            400
        );
    }

    const totalPixels = width * height;

    if (totalPixels > MAX_IMAGE_PIXELS) {
        throw new ErroOperacaoVeiculo("A imagem possui resolução total muito alta.", 400);
    }
}

/* Rotas */
/* Rota para pegar todos os veículos do banco de dados */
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

/* Rota para cadastro de veículo */
router.post("/operacoes", exigirAdmin, async (req, res) => {
    const entrada = abrirOperacaoSchema.safeParse(req.body);
    if (!entrada.success) return res.status(400).json({ ok: false, erro: "Operação inválida." });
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
        if (!operacao.hashConfirmacao) exigirOperacaoAtiva(operacao);
        const objetos = operacao.hashConfirmacao
            ? []
            : await prisma.objetoImagem.findMany({
                  where: { operacaoId: id, estado: "PRONTO" },
                  select: { fotoId: true, caminho: true },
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
        if (erro instanceof ErroOperacaoVeiculo) return responderErroOperacao(res, erro);
        capturarErro(erro, "database", "abrir_operacao_veiculo");
        return res.status(500).json({ ok: false, erro: "Não foi possível iniciar a operação." });
    }
});

router.get("/operacoes/:operacaoId", exigirAdmin, async (req, res) => {
    try {
        const id = lerUuid(req.params.operacaoId);
        const operacao = await prisma.operacaoVeiculo.findFirst({
            where: { id, adminId: res.locals.usuario.id },
            select: {
                expiraEm: true,
                resposta: true,
                hashConfirmacao: true,
                objetos: {
                    where: { estado: "PRONTO" },
                    select: { fotoId: true, caminho: true },
                },
            },
        });
        if (!operacao) throw new ErroOperacaoVeiculo("Operação indisponível.", 404);
        if (!operacao.hashConfirmacao) exigirOperacaoAtiva(operacao);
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
        if (erro instanceof ErroOperacaoVeiculo) return responderErroOperacao(res, erro);
        capturarErro(erro, "database", "consultar_operacao_veiculo");
        return res.status(500).json({ ok: false, erro: "Não foi possível consultar a operação." });
    }
});

router.post("/", exigirAdmin, async (req, res) => {
    const resultado = criarVeiculoSchema.safeParse(req.body);
    if (!resultado.success) {
        return res.status(400).json({
            ok: false,
            erro: "Dados do veículo inválidos.",
            campos: formatarErrosZod(resultado.error),
        });
    }

    const { imagens, ...dadosVeiculo } = resultado.data;
    const adminId = res.locals.usuario.id;
    try {
        const id = lerUuid(req.header("x-operacao-id"));
        const resposta = await confirmarOperacao(
            prisma,
            { id, adminId, tipo: "CADASTRO", veiculoId: null },
            resultado.data,
            async (tx) => {
                const objetos = await associarUploads(tx, id, imagens, storageBase);
                const veiculo = await criarVeiculoNaTransacao(
                    tx,
                    registrarAuditoria,
                    {
                        ...dadosVeiculo,
                        ...(imagens.length
                            ? {
                                  imagens: {
                                      create: imagens.map((url, ordem) => ({
                                          url,
                                          ordem,
                                          objetoImagem: { connect: { id: objetos.get(url)! } },
                                      })),
                                  },
                              }
                            : {}),
                    },
                    adminId
                );
                return { ok: true, veiculo };
            }
        );
        return res.status(201).json(resposta);
    } catch (erro) {
        if (erro instanceof ErroOperacaoVeiculo) return responderErroOperacao(res, erro);
        capturarErro(erro, "database", "cadastrar_veiculo");
        logError("vehicle_create_failed", erro, {
            component: "database",
            operation: "cadastrar_veiculo",
            status: 500,
        });
        try {
            await registrarAuditoria({
                acao: AcaoAuditoria.VEICULO_CRIADO,
                resultado: ResultadoAuditoria.FALHA,
                adminId,
            });
        } catch (erroAuditoria) {
            capturarErro(erroAuditoria, "audit", "registrar_falha_criacao");
        }
        return res.status(500).json({ ok: false, erro: "Erro ao cadastrar veículo." });
    }
});

const limiteUpload = criarLimiteUpload(() => Sentry.metrics.count("upload.rate_limited", 1));

router.post("/upload-imagens", exigirAdmin, limiteUpload, receberUmaImagem, async (req, res) => {
    const adminId = res.locals.usuario.id;
    let objetoId: string | undefined;
    try {
        const operacaoId = lerUuid(req.header("x-operacao-id"));
        const fotoId = lerUuid(req.header("x-foto-id"));
        const arquivo = (req.files as Express.Multer.File[] | undefined)?.[0];
        if (!arquivo) throw new ErroOperacaoVeiculo("Nenhuma fotografia enviada.", 400);
        const { objeto, pronto } = await reservarUpload(
            prisma,
            operacaoId,
            adminId,
            fotoId,
            arquivo.buffer
        );
        const url = storageImagens.getPublicUrl(objeto.caminho).data.publicUrl;
        if (pronto) return res.json({ ok: true, urls: [url] });

        objetoId = objeto.id;
        await validarImagem(arquivo);
        const imagem = await sharp(arquivo.buffer, { limitInputPixels: MAX_IMAGE_PIXELS })
            .rotate()
            .resize({ width: 1920, height: 1920, fit: "inside", withoutEnlargement: true })
            .webp({ quality: 82, effort: 4 })
            .toBuffer();

        const { error } = await storageImagens.upload(objeto.caminho, imagem, {
            cacheControl: "31536000",
            upsert: false,
            contentType: "image/webp",
        });
        if (error) throw error;
        await concluirUpload(prisma, objeto.id, operacaoId, adminId, (tx) =>
            registrarAuditoria(
                {
                    acao: AcaoAuditoria.IMAGENS_UPLOAD,
                    resultado: ResultadoAuditoria.SUCESSO,
                    adminId,
                    detalhes: { quantidadeImagens: 1 },
                },
                tx
            )
        );
        Sentry.metrics.count("upload.success", 1, { attributes: { component: "upload" } });
        return res.json({ ok: true, urls: [url] });
    } catch (erro) {
        if (objetoId) {
            try {
                await prisma.objetoImagem.updateMany({
                    where: { id: objetoId, estado: "ENVIANDO" },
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
        if (erro instanceof ErroOperacaoVeiculo && !objetoId)
            return responderErroOperacao(res, erro);
        capturarErro(erro, "upload", "upload_imagens");
        Sentry.metrics.count("upload.failure", 1, { attributes: { component: "upload" } });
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
                detalhes: { motivo: "ERRO_UPLOAD" },
            });
        } catch (erroAuditoria) {
            capturarErro(erroAuditoria, "audit", "registrar_falha_upload");
        }
        if (erro instanceof ErroOperacaoVeiculo) return responderErroOperacao(res, erro);
        return res
            .status(500)
            .json({ ok: false, erro: "Não foi possível enviar a fotografia. Tente novamente." });
    }
});

router.get("/vendas/ultimos-45-dias", exigirAdmin, async (req, res) => {
    try {
        const hoje = new Date();

        const datas = Array.from({ length: 45 }, (_, index) => {
            const data = new Date(hoje);

            data.setDate(hoje.getDate() - (44 - index));

            return new Intl.DateTimeFormat("en-CA", {
                timeZone: "America/Sao_Paulo",
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
            }).format(data);
        });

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
});

/* Rota para pegar dados do veículo específico */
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

/* Rota para editar informações de um veículo */
router.patch("/:id", exigirAdmin, async (req, res) => {
    const resultadoParams = idVeiculoSchema.safeParse(req.params);

    if (!resultadoParams.success) {
        return res.status(400).json({
            ok: false,
            erro: "ID inválido.",
        });
    }

    const resultadoBody = atualizarVeiculoSchema.safeParse(req.body);

    if (!resultadoBody.success) {
        return res.status(400).json({
            ok: false,
            erro: "Dados do veículo inválidos.",
            campos: formatarErrosZod(resultadoBody.error),
        });
    }

    const { id } = resultadoParams.data;

    const { imagens: imagensEdicao, ...dados } = resultadoBody.data;

    const usuario = res.locals.usuario;

    try {
        const operacaoId = lerUuid(req.header("x-operacao-id"));
        async function editar(tx: Prisma.TransactionClient) {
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

            //Validação das alterações nas imagens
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

                //Não permitir imagens duplicadas
                if (
                    new Set(idsMantidos).size !== idsMantidos.length ||
                    new Set(urlsNovas).size !== urlsNovas.length
                ) {
                    throw new ErroOperacaoVeiculo("Existem fotografias duplicadas na edição.", 400);
                }

                //Validar propriedade das imagens existentes
                const idsAtuais = new Set(existente.imagens.map((imagem) => imagem.id));

                if (idsMantidos.some((imagemId) => !idsAtuais.has(imagemId))) {
                    throw new ErroOperacaoVeiculo(
                        "Uma das fotografias não pertence a este veículo.",
                        400
                    );
                }

                //Comparar também a ordem
                const listaAtual = existente.imagens.map((imagem) => ({ id: imagem.id }));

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
                    veiculo: { ...veiculo, imagens: imagens.map(imagemPublica) },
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
                imagensRemovidas = existente.imagens.filter(
                    (imagem) => !conjuntoMantidos.has(imagem.id)
                );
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
                    adminId: usuario.id,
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
                veiculo: { ...veiculo, imagens: imagens.map(imagemPublica) },
                ...(pendente
                    ? {
                          aviso: "O veículo foi atualizado. A limpeza das fotografias removidas está pendente.",
                      }
                    : {}),
            };
        }
        const resposta = await confirmarOperacao(
            prisma,
            { id: operacaoId, adminId: usuario.id, tipo: "EDICAO", veiculoId: id },
            resultadoBody.data,
            editar
        );
        return res.json(resposta);
    } catch (error) {
        if (error instanceof ErroOperacaoVeiculo) return responderErroOperacao(res, error);

        capturarErro(error, "database", "atualizar_veiculo");

        logError("vehicle_update_failed", error, {
            component: "database",
            operation: "editar_veiculo",
            status: 500,
        });

        try {
            await registrarAuditoria({
                acao: AcaoAuditoria.VEICULO_ATUALIZADO,
                resultado: ResultadoAuditoria.FALHA,
                adminId: usuario.id,
                veiculoId: id,
            });
        } catch (erroAuditoria) {
            capturarErro(erroAuditoria, "audit", "registrar_falha_atualizacao");

            logError("vehicle_update_failure_audit_failed", error, {
                component: "audit",
                operation: "registrar_falha_atualizacao",
            });
        }

        return res.status(500).json({
            ok: false,
            erro: "Erro inesperado ao editar veículo.",
        });
    }
});

/* Rota para indicar veículos como vendidos */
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
                where: { id },
                select: { imagens: { select: { url: true, objetoImagemId: true } } },
            });
            if (!veiculo) throw new ErroOperacaoVeiculo("Veículo não encontrado.", 404);
            await tx.veiculo.delete({ where: { id } });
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
        if (error instanceof ErroOperacaoVeiculo) return responderErroOperacao(res, error);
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

            logError("vehicle_sale_failure_audit_failed", erroAuditoria, {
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

export default router;
