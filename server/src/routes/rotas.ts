import { Router } from "express";
import * as Sentry from "@sentry/node";

import { supabase } from "../services/supabase.js";

import { AcaoAuditoria, ResultadoAuditoria } from "../generated/prisma/enums.js";
import type { Prisma } from "../generated/prisma/client.js";
import { prisma } from "../services/prisma.js";

import { registrarAuditoria } from "../services/audit.js";
import { criarVeiculoComAuditoria } from "../services/criarVeiculo.js";
import { capturarErro } from "../services/monitoring.js";
import { logError, logInfo } from "../services/logger.js";

import multer from "multer";
import sharp, { type Metadata } from "sharp";

import { exigirAdmin } from "../middlewares/exigirAdmin.js";
import { rateLimit } from "express-rate-limit";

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

const FORMATOS_IMAGEM = new Set(["jpeg", "png", "webp"]);

/* Funções */
function extrairCaminhoStorageDaUrl(url: string) {
    try {
        const marcador = "/storage/v1/object/public/Imagens/";

        const indice = url.indexOf(marcador);

        if (indice === -1) {
            return null;
        }

        const caminho = decodeURIComponent(url.slice(indice + marcador.length));

        if (!caminho.startsWith("veiculos/")) {
            return null;
        }

        return caminho;
    } catch {
        return null;
    }
}

async function removerImagensOrfas(urls: string[]) {
    if (urls.length === 0) {
        return;
    }

    const urlsUnicas = [...new Set(urls)];

    const imagensReferenciadas = await prisma.imagemVeiculo.findMany({
        where: {
            url: {
                in: urlsUnicas,
            },
        },

        select: {
            url: true,
        },
    });

    const urlsReferenciadas = new Set(imagensReferenciadas.map((imagem) => imagem.url));

    const caminhosOrfaos = urlsUnicas
        .filter((url) => !urlsReferenciadas.has(url))
        .map(extrairCaminhoStorageDaUrl)
        .filter((caminho): caminho is string => caminho !== null);

    if (caminhosOrfaos.length === 0) {
        return;
    }

    const { error } = await supabase.storage.from("Imagens").remove(caminhosOrfaos);

    if (error) {
        throw error;
    }
}

class ErroImagensVeiculo extends Error {
    constructor(
        mensagem: string,
        public readonly status = 400
    ) {
        super(mensagem);
        this.name = "ErroImagensVeiculo";
    }
}

function urlImagemNovaPermitida(valor: string): boolean {
    try {
        const prefixo = supabase.storage
            .from("Imagens")
            .getPublicUrl("veiculos/").data.publicUrl;

        const base = new URL(prefixo);
        const candidata = new URL(valor);

        const nomeArquivo = candidata.pathname.slice(
            base.pathname.length
        );

        return (
            candidata.origin === base.origin &&
            candidata.pathname.startsWith(base.pathname) &&
            candidata.search === "" &&
            candidata.hash === "" &&
            /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.webp$/i.test(
                nomeArquivo
            )
        );
    } catch {
        return false;
    }
}

async function tentarLimparUploadsOrfaos(urls: string[]) {
    const urlsValidas = urls.filter(urlImagemNovaPermitida);

    if (urlsValidas.length === 0) return;

    try {
        await removerImagensOrfas(urlsValidas);
    } catch (error) {
        capturarErro(error, "storage", "limpar_uploads_orfaos");

        logError("orphan_upload_cleanup_failed", error, {
            component: "storage",
            operation: "limpar_uploads_orfaos",
        });
    }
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
        throw new Error("A imagem está corrompida ou posssui dimensões inválidas.");
    }

    const { width, height, format } = metadata;

    if (!width || !height || !format) {
        throw new Error("Não foi possível identificar as dimensões da imagem.");
    }

    if (!FORMATOS_IMAGEM.has(format)) {
        throw new Error("Formato real da imagem não permitido.");
    }

    if (width > MAX_IMAGE_WIDTH || height > MAX_IMAGE_HEIGHT) {
        throw new Error(
            `À imagem excede a resolução máxima de ${MAX_IMAGE_WIDTH}x${MAX_IMAGE_HEIGHT}px.`
        );
    }

    const totalPixels = width * height;

    if (totalPixels > MAX_IMAGE_PIXELS) {
        throw new Error("A imagem possui resolução total muito alta.");
    }
}

/* Rotas */
/* Rota para pegar todos os veículos do banco de dados */
router.get("/", async (req, res) => {
    try {
        const veiculos = await prisma.veiculo.findMany({
            include: {
                imagens: {
                    orderBy: [
                        { ordem: "asc" },
                        { id: "asc" },
                    ],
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

    try {
        const veiculo = await criarVeiculoComAuditoria(
            prisma,
            registrarAuditoria,
            {
                ...dadosVeiculo,

                ...(imagens.length > 0
                    ? {
                          imagens: {
                              create: imagens.map((url, index) => ({
                                  url,
                                  ordem: index,
                              })),
                          },
                      }
                    : {}),
            },
            res.locals.usuario.id
        );
        return res.status(201).json({
            ok: true,
            veiculo,
        });
    } catch (error) {
        capturarErro(error, "database", "cadastrar_veiculo");

        logError("vehicle_create_failed", error, {
            component: "database",
            operation: "cadastrar_veiculo",
            status: 500,
        });

        try {
            await removerImagensOrfas(imagens);
        } catch (erroLimpeza) {
            capturarErro(erroLimpeza, "storage", "limpar_imagens_orfas");

            logError("orphan_image_cleanup_failed", error, {
                component: "storage",
                operation: "limpar_imagens_orfas",
            });
        }

        return res.status(500).json({
            ok: false,
            erro: "Erro ao cadastrar veículo.",
        });
    }
});

/* Rota para upload de imagens no cadastro */
const upload = multer({
    storage: multer.memoryStorage(),

    limits: {
        fileSize: 8 * 1024 * 1024,
        files: 20,
        fields: 0,
        parts: 20,
    },

    fileFilter: (req, file, callback) => {
        const tiposPermitidos = ["image/jpeg", "image/png", "image/webp"];

        if (!tiposPermitidos.includes(file.mimetype)) {
            return callback(
                new Error("Formato de imagem não permitido. Utilize JPG, PNG ou WebP.")
            );
        }

        callback(null, true);
    },
});

const limiteUpload = rateLimit({
    windowMs: 15 * 60 * 1000,

    limit: 20,

    standardHeaders: "draft-8",
    legacyHeaders: false,

    handler: (_req, res) => {
        Sentry.metrics.count("upload.rate_limited", 1);

        return res.status(429).json({
            ok: false,
            erro: "Muitos uploads. Aguarde alguns minutos.",
        });
    },
});

router.post(
    "/upload-imagens",
    exigirAdmin,
    limiteUpload,
    upload.array("imagens", 20),
    async (req, res) => {
        const caminhosEnviados: string[] = [];

        const usuario = res.locals.usuario;

        try {
            const arquivos = req.files as Express.Multer.File[];

            if (!arquivos || arquivos.length === 0) {
                await registrarAuditoria({
                    acao: AcaoAuditoria.IMAGENS_UPLOAD,
                    resultado: ResultadoAuditoria.FALHA,
                    adminId: usuario.id,
                    detalhes: {
                        motivo: "NENHUMA_IMAGEM_ENVIADA",
                    },
                });

                return res.status(400).json({
                    ok: false,
                    erro: "Nenhuma imagem enviada.",
                });
            }

            for (const arquivo of arquivos) {
                await validarImagem(arquivo);
            }

            const urls: string[] = [];

            for (const arquivo of arquivos) {
                const imagemOtimizada = await sharp(arquivo.buffer)
                    .rotate()
                    .resize({
                        width: 1920,
                        height: 1920,
                        fit: "inside",
                        withoutEnlargement: true,
                    })
                    .webp({
                        quality: 82,
                        effort: 4,
                    })
                    .toBuffer();

                const nomeArquivo = `${crypto.randomUUID()}.webp`;

                const caminho = `veiculos/${nomeArquivo}`;

                const { error } = await supabase.storage
                    .from("Imagens")
                    .upload(caminho, imagemOtimizada, {
                        cacheControl: "31536000",
                        upsert: false,
                        contentType: "image/webp",
                    });

                if (error) {
                    throw error;
                }

                caminhosEnviados.push(caminho);

                const { data } = supabase.storage.from("Imagens").getPublicUrl(caminho);

                urls.push(data.publicUrl);
            }

            await registrarAuditoria({
                acao: AcaoAuditoria.IMAGENS_UPLOAD,
                resultado: ResultadoAuditoria.SUCESSO,
                adminId: usuario.id,
                detalhes: {
                    quantidadeImagens: urls.length,
                },
            });

            Sentry.metrics.count("upload.success", 1, {
                attributes: {
                    component: "upload",
                },
            });

            return res.json({
                ok: true,
                urls,
            });
        } catch (error) {
            capturarErro(error, "upload", "upload_imagens");

            Sentry.metrics.count("upload.failure", 1, {
                attributes: {
                    component: "upload",
                },
            });

            logError("image_upload_failed", error, {
                component: "upload",
                operation: "upload_imagens",
                status: 500,
            });

            if (caminhosEnviados.length > 0) {
                const { error: erroLimpeza } = await supabase.storage
                    .from("Imagens")
                    .remove(caminhosEnviados);

                if (erroLimpeza) {
                    capturarErro(erroLimpeza, "storage", "limpar_upload_parcial");

                    logError("partial_upload_cleanup_failed", erroLimpeza, {
                        component: "storage",
                        operation: "limpar_upload_parcial",
                    });
                }
            }

            try {
                await registrarAuditoria({
                    acao: AcaoAuditoria.IMAGENS_UPLOAD,
                    resultado: ResultadoAuditoria.FALHA,
                    adminId: usuario.id,
                    detalhes: {
                        motivo: "ERRO_UPLOAD",
                    },
                });
            } catch (erroAuditoria) {
                capturarErro(erroAuditoria, "audit", "registrar_falha_upload");

                logError("upload_failure_audit_failed", erroAuditoria, {
                    component: "audit",
                    operation: "registrar_falha_upload",
                });
            }

            return res.status(500).json({
                ok: false,
                erro: "Erro ao enviar imagens.",
            });
        }
    }
);

/* Rota para buscar vendas dos últimos 45 dias */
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
                    orderBy: [
                        { ordem: "asc" },
                        { id: "asc" },
                    ],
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

    const {
        imagens: imagensEdicao,
        ...dados
    } = resultadoBody.data;

    const urlsNovasInformadas =
        imagensEdicao?.flatMap((imagem) =>
            "url" in imagem ? [imagem.url] : []
    ) ?? [];

    const usuario = res.locals.usuario;

    try {
        const resultadoAtualizacao = await prisma.$transaction(async (tx) => {
            const existente = await tx.veiculo.findUnique({
                where: { id },
                include: {
                    imagens: {
                        orderBy: [
                            { ordem: "asc" },
                            { id: "asc" },
                        ],
                    },
                },
            });

            if (!existente) {
                return null;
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
                    }
                    else {
                        urlsNovas.push(imagem.url);
                    }
                }

                //Não permitir imagens duplicadas
                if (
                    new Set(idsMantidos).size !== idsMantidos.length ||
                    new Set(urlsNovas).size !== urlsNovas.length
                ) {
                    throw new ErroImagensVeiculo(
                        "Existem fotografias duplicadas na edição."
                    );
                }

                //Validar propriedade das imagens existentes
                const idsAtuais = new Set(
                    existente.imagens.map((imagem) => imagem.id)
                );

                if (idsMantidos.some((imagemId) => !idsAtuais.has(imagemId))) {
                    throw new ErroImagensVeiculo(
                        "Uma das fotografias não pertence a este veículo."
                    );
                }

                //Validar URLs das imagens recém-enviadas
                if (urlsNovas.some((url) => !urlImagemNovaPermitida(url))) {
                    throw new ErroImagensVeiculo(
                        "Uma das novas fotografias possui URL inválida."
                    );
                }

                //Impedir associação de arquivos já utilizados
                if (urlsNovas.length > 0) {
                    const imagemUtilizada =
                        await tx.imagemVeiculo.findFirst({
                            where: {
                                url: { in: urlsNovas },
                            },
                            select: { id: true },
                        });

                    if (imagemUtilizada) {
                        throw new ErroImagensVeiculo(
                            "Uma das fotografias já está cadastrada.",
                            409
                        );
                    }
                }

                //Comparar também a ordem
                const listaAtual = existente.imagens.map(
                    (imagem) => ({ id: imagem.id })
                );

                houveMudancaImagens = 
                    JSON.stringify(imagensEdicao) !==
                    JSON.stringify(listaAtual);

                if (houveMudancaImagens) {
                    camposAlterados.push("imagens");
                }
            }

            // Sem mudanças
            if (camposAlterados.length === 0) {
                return {
                    veiculo: existente,
                    alterado: false,
                    urlsRemovidas: [] as string[],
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
            let urlsRemovidas: string[] = [];

            if (
                imagensEdicao !== undefined &&
                houveMudancaImagens
            ) {
                const conjuntoMantidos = new Set(idsMantidos);

                // Identificar arquivos removidos
                urlsRemovidas = existente.imagens
                    .filter(
                        (imagem) => !conjuntoMantidos.has(imagem.id)
                    )
                    .map((imagem) => imagem.url);

                // Remover somente registros não preservados
                await tx.imagemVeiculo.deleteMany({
                    where: {
                        veiculoId: id,
                        ...(idsMantidos.length > 0
                            ? {
                                id: {
                                    notIn: idsMantidos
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
                            },
                        });
                    }
                }

            }

            // Atualiza os campos que mudaram
            const atualizado =
                await tx.veiculo.findUniqueOrThrow({
                    where: { id },
                    include: {
                        imagens: {
                            orderBy: [
                                { ordem: "asc" },
                                { id: "asc" },
                            ],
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

            return {
                veiculo: atualizado,
                alterado: true,
                urlsRemovidas,
            };
        });

        if (!resultadoAtualizacao) {
            await tentarLimparUploadsOrfaos(urlsNovasInformadas);

            return res.status(404).json({
                ok: false,
                erro: "Veículo não encontrado.",
            });
        }

        if (!resultadoAtualizacao.alterado) {
            return res.json({
                ok: true,
                mensagem: "Nenhuma alteração foi realizada.",
                veiculo: resultadoAtualizacao.veiculo,
            });
        }

        let aviso: string | undefined;

        if (resultadoAtualizacao.urlsRemovidas.length > 0) {
            try {
                await removerImagensOrfas(
                    resultadoAtualizacao.urlsRemovidas
                );
            } catch (erroStorage) {
                capturarErro(
                    erroStorage,
                    "storage",
                    "remover_imagens_edicao"
                );

                logError(
                    "vehicle_edit_image_cleanup_failed",
                    erroStorage,
                    {
                        component: "storage",
                        operation: "remover_imagens_edicao",
                    }
                );

                aviso = "O veículo foi atualizado, mas algumas fotografias removidas ainda precisam ser excluídas do armazenamento.";
            }
        }

        return res.json({
            ok: true,
            mensagem: "Veículo atualizado com sucesso.",
            veiculo: resultadoAtualizacao.veiculo,
            ...(aviso ? { aviso } : {}),
        });
    } catch (error) {
        await tentarLimparUploadsOrfaos(urlsNovasInformadas);

        if (error instanceof ErroImagensVeiculo) {
            return res.status(error.status).json({
                ok: false,
                erro: error.message,
            });
        }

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
        const veiculo = await prisma.veiculo.findUnique({
            where: {
                id,
            },

            select: {
                id: true,

                imagens: {
                    select: {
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

        await prisma.$transaction(async (tx) => {
            await tx.veiculo.delete({
                where: {
                    id,
                },
            });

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
        });

        let limpezaImagens: "concluida" | "nao_necessaria" | "pendente" = "nao_necessaria";
        try {
            if (veiculo.imagens.length > 0) {
                const base = new URL(supabase.storage.from("Imagens").getPublicUrl("veiculos/").data.publicUrl);
                const classificar = (valor: string) => {
                    try {
                        const url = new URL(valor);
                        if (urlImagemNovaPermitida(valor)) return "gerenciada" as const;
                        if ((url.protocol === "https:" || url.protocol === "http:") &&
                            url.origin !== base.origin && !url.pathname.includes("/storage/v1/object/")) {
                            return "externa" as const;
                        }
                    } catch { /* URL inválida exige verificação. */ }
                    return "incerta" as const;
                };

                const urls = [...new Set(veiculo.imagens.map((imagem) => imagem.url))];
                const gerenciadas = urls.filter((url) => classificar(url) === "gerenciada");
                let pendente = urls.some((url) => classificar(url) === "incerta");

                if (gerenciadas.length > 0) {
                    // Comparar caminhos canônicos com todas as referências restantes; uma URL
                    // gerenciada não reconhecida impede a exclusão por segurança.
                    const referencias = await prisma.imagemVeiculo.findMany({ select: { url: true } });
                    const referenciaIncerta = referencias.some((imagem) => classificar(imagem.url) === "incerta");
                    if (referenciaIncerta) {
                        pendente = true;
                    } else {
                        const caminhosEmUso = new Set(referencias
                            .filter((imagem) => classificar(imagem.url) === "gerenciada")
                            .map((imagem) => extrairCaminhoStorageDaUrl(imagem.url)));
                        const caminhos = [...new Set(gerenciadas.map(extrairCaminhoStorageDaUrl)
                            .filter((caminho): caminho is string => caminho !== null && !caminhosEmUso.has(caminho)))];
                        if (caminhos.length > 0) {
                            const { data, error } = await supabase.storage.from("Imagens").remove(caminhos);
                            if (error) throw error;
                            const solicitados = new Set(caminhos);
                            const confirmados = new Set<string>();
                            const respostaExata = Array.isArray(data) && data.length === solicitados.size &&
                                data.every((objeto) => {
                                    if (!objeto || typeof objeto !== "object" ||
                                        ("bucket_id" in objeto && objeto.bucket_id !== "Imagens") ||
                                        typeof objeto.name !== "string" || !solicitados.has(objeto.name) ||
                                        confirmados.has(objeto.name)) return false;
                                    confirmados.add(objeto.name);
                                    return true;
                                });
                            if (respostaExata && confirmados.size === solicitados.size) limpezaImagens = "concluida";
                            else pendente = true;
                        }
                    }
                }
                if (pendente) limpezaImagens = "pendente";
            }
        } catch (error) {
            limpezaImagens = "pendente";
            capturarErro(error, "storage", "remover_imagens_veiculo_vendido");
            logError("sold_vehicle_image_cleanup_failed", error, {
                component: "storage",
                operation: "remover_imagens_veiculo_vendido",
            });
        }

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
