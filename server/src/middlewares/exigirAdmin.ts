import type { Request, Response, NextFunction } from "express";
import { jwtVerify } from "jose";

const emailsAdministradores = new Set(
    (process.env.ADMIN_EMAILS ?? "")
        .split(",")
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean)
);

const segredo = process.env.INTERNAL_AUTH_SECRET;

if (!segredo || Buffer.from(segredo, "base64").length !== 32) {
    throw new Error("INTERNAL_AUTH_SECRET inválido ou ausente.");
}

const chave = Buffer.from(segredo, "base64");

type ResultadoAdmin =
    | {
          ok: true;
          usuario: {
              id: string;
              email: string;
          };
      }
    | {
          ok: false;
          status: 401 | 403;
          erro: string;
      };

async function verificarCredencialAdmin(req: Request): Promise<ResultadoAdmin> {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
        return {
            ok: false,
            status: 401,
            erro: "Autenticação necessária.",
        };
    }

    const token = authorization.slice(7).trim();

    if (!token) {
        return {
            ok: false,
            status: 401,
            erro: "Credencial ausente.",
        };
    }

    try {
        const { payload } = await jwtVerify(token, chave, {
            issuer: "moveo-motors-nextjs",
            audience: "moveo-motors-express",
            algorithms: ["HS256"],
            clockTolerance: 5,
        });

        const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";

        const id = payload.sub;

        if (!id || !email || !emailsAdministradores.has(email)) {
            return {
                ok: false,
                status: 403,
                erro: "Acesso não autorizado.",
            };
        }

        return {
            ok: true,
            usuario: {
                id,
                email,
            },
        };
    } catch {
        return {
            ok: false,
            status: 401,
            erro: "Credencial inválida ou expirada.",
        };
    }
}

// Identificação opcional para separar as cotas antes de processar o corpo.
// Uma credencial ausente ou inválida nunca recebe a cota administrativa.
export async function identificarAdmin(req: Request, res: Response, next: NextFunction) {
    if (req.headers.authorization) {
        const resultado = await verificarCredencialAdmin(req);

        res.locals.resultadoAdmin = resultado;

        if (resultado.ok) {
            res.locals.usuario = resultado.usuario;
        }
    }

    next();
}

export async function exigirAdmin(req: Request, res: Response, next: NextFunction) {
    const resultado =
        (res.locals.resultadoAdmin as ResultadoAdmin | undefined) ??
        (await verificarCredencialAdmin(req));

    if (!resultado.ok) {
        return res.status(resultado.status).json({
            ok: false,
            erro: resultado.erro,
        });
    }

    res.locals.usuario = resultado.usuario;

    return next();
}
