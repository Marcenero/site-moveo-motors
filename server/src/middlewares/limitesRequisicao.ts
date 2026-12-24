import type { RequestHandler, Response } from "express";
import { rateLimit } from "express-rate-limit";

const JANELA_MS = 15 * 60 * 1000;

export const LIMITES_REQUISICAO = {
    publico: 100,
    admin: 240,
    upload: 120,
} as const;

type RegistrarBloqueio = () => void;

function mensagemLimite(res: Response, mensagem: string) {
    const segundos = Number(res.getHeader("Retry-After"));

    const espera =
        Number.isFinite(segundos) && segundos > 0
            ? `Aguarde ${Math.ceil(segundos)} segundos e tente novamente.`
            : "Aguarde alguns minutos e tente novamente.";

    return res.status(429).json({
        ok: false,
        erro: `${mensagem} ${espera}`,
    });
}

const opcoesComuns = {
    windowMs: JANELA_MS,
    standardHeaders: "draft-8",
    legacyHeaders: false,
} as const;

export function criarLimiteGeral(registrarBloqueio: RegistrarBloqueio): RequestHandler {
    // O gerador padrão da biblioteca usa o IP do Express e trata IPv6.
    const publico = rateLimit({
        ...opcoesComuns,
        identifier: "publico",
        limit: LIMITES_REQUISICAO.publico,

        handler: (_req, res) => {
            registrarBloqueio();

            return mensagemLimite(res, "Muitas requisições.");
        },
    });

    const admin = rateLimit({
        ...opcoesComuns,
        identifier: "admin",
        limit: LIMITES_REQUISICAO.admin,

        keyGenerator: (_req, res) => res.locals.usuario.id as string,

        handler: (_req, res) => {
            registrarBloqueio();

            return mensagemLimite(res, "Limite de requisições administrativas atingido.");
        },
    });

    return (req, res, next) => {
        // O usuário é definido pelo middleware de autenticação interna.
        if (res.locals.usuario?.id) {
            return admin(req, res, next);
        }

        return publico(req, res, next);
    };
}

export function criarLimiteUpload(registrarBloqueio: RegistrarBloqueio): RequestHandler {
    // Deve ser usado depois de exigirAdmin e antes de receberUmaImagem.
    return rateLimit({
        ...opcoesComuns,
        identifier: "upload",
        limit: LIMITES_REQUISICAO.upload,

        keyGenerator: (_req, res) => res.locals.usuario.id as string,

        requestPropertyName: "rateLimitUpload",

        handler: (_req, res) => {
            registrarBloqueio();

            return mensagemLimite(res, "Limite de uploads atingido.");
        },
    });
}
