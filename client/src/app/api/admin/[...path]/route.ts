import { NextRequest, NextResponse } from "next/server";
import { SignJWT } from "jose";

import { verificarAdmin } from "../../../../lib/auth/admin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const backendUrl = process.env.BACKEND_INTERNAL_URL;
const segredo = process.env.INTERNAL_AUTH_SECRET;

function obterChave() {
    if (!segredo || Buffer.from(segredo, "base64").length !== 32) {
        throw new Error("INTERNAL_AUTH_SECRET inválido.");
    }

    return Buffer.from(segredo, "base64");
}

type Contexto = {
    params: Promise<{ path: string[] }>;
};

function origemAutorizada(request: NextRequest) {
    const origem = request.headers.get("origin");
    const contextoFetch = request.headers.get("sec-fetch-site");
    if (!origem || (contextoFetch && contextoFetch !== "same-origin")) return false;
    if (origem === request.nextUrl.origin) return true;

    try {
        const publica = new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "");
        return origem === publica.origin && request.headers.get("host") === publica.host;
    } catch {
        return false;
    }
}

function rotaPermitida(metodo: string, path: string[]): boolean {
    const caminho = `/${path.join("/")}`;

    if (metodo === "GET") {
        return (
            caminho === "/veiculos" ||
            /^\/veiculos\/\d+$/.test(caminho) ||
            /^\/veiculos\/operacoes\/[0-9a-f-]{36}$/i.test(caminho) ||
            caminho === "/veiculos/vendas/ultimos-45-dias" ||
            caminho === "/audit"
        );
    }

    if (metodo === "POST") {
        return (
            caminho === "/veiculos" ||
            caminho === "/veiculos/operacoes" ||
            caminho === "/veiculos/upload-imagens"
        );
    }

    if (metodo === "PATCH") {
        return /^\/veiculos\/\d+$/.test(caminho) || /^\/veiculos\/\d+\/vendido$/.test(caminho);
    }

    return false;
}

async function encaminhar(request: NextRequest, contexto: Contexto) {
    // Bloqueia chamadas de origens diferentes à aplicação.
    if (!["GET", "HEAD"].includes(request.method) && !origemAutorizada(request)) {
        return NextResponse.json({ ok: false, erro: "Origem não autorizada." }, { status: 403 });
    }

    const resultado = await verificarAdmin();

    if (!resultado.autorizado) {
        const status = resultado.motivo === "forbidden" ? 403 : 401;

        return NextResponse.json({ ok: false, erro: "Acesso não autorizado." }, { status });
    }

    if (!backendUrl) {
        return NextResponse.json({ ok: false, erro: "Backend indisponível." }, { status: 503 });
    }

    const { path } = await contexto.params;

    // Não permitir segmentos especiais no caminho.
    if (
        path.length === 0 ||
        path.some(
            (segmento) =>
                !segmento ||
                segmento === "." ||
                segmento === ".." ||
                segmento.includes("/") ||
                segmento.includes("\\")
        )
    ) {
        return NextResponse.json({ ok: false, erro: "Caminho inválido." }, { status: 400 });
    }

    // Somente namespaces de API conhecidos.
    if (!["veiculos", "audit"].includes(path[0])) {
        return NextResponse.json({ ok: false, erro: "Rota não permitida." }, { status: 404 });
    }

    if (!rotaPermitida(request.method, path)) {
        return NextResponse.json(
            {
                ok: false,
                erro: "Operação não permitida.",
            },
            { status: 404 }
        );
    }

    const jwt = await new SignJWT({
        email: resultado.usuario.email,
    })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(resultado.usuario.id)
        .setIssuer("moveo-motors-nextjs")
        .setAudience("moveo-motors-express")
        .setIssuedAt()
        .setExpirationTime("60s")
        .sign(obterChave());

    const destino = new URL(
        path.map(encodeURIComponent).join("/"),
        `${backendUrl.replace(/\/$/, "")}/`
    );

    destino.search = request.nextUrl.search;

    const headers = new Headers();

    headers.set("Authorization", `Bearer ${jwt}`);

    const contentType = request.headers.get("content-type");

    if (contentType) {
        headers.set("Content-Type", contentType);
    }
    for (const nome of ["x-operacao-id", "x-foto-id"]) {
        const valor = request.headers.get(nome);
        if (valor) headers.set(nome, valor);
    }

    const possuiCorpo = !["GET", "HEAD"].includes(request.method);
    const upload = request.method === "POST" && path.join("/") === "veiculos/upload-imagens";

    try {
        const corpo = upload ? request.body : possuiCorpo ? await request.arrayBuffer() : undefined;
        const init: RequestInit & { duplex?: "half" } = {
            method: request.method,
            headers,
            body: corpo,
            cache: "no-store",
            signal: AbortSignal.timeout(30000),
            redirect: "manual",
            ...(upload && corpo ? { duplex: "half" } : {}),
        };
        const response = await fetch(destino, init);

        const respostaHeaders = new Headers();

        const tipo = response.headers.get("content-type");

        if (tipo) {
            respostaHeaders.set("Content-Type", tipo);
        }

        for (const nome of ["Retry-After", "RateLimit", "RateLimit-Policy"]) {
            const valor = response.headers.get(nome);

            if (valor) {
                respostaHeaders.set(nome, valor);
            }
        }

        respostaHeaders.set("Cache-Control", "no-store");

        return new NextResponse(response.body, {
            status: response.status,
            headers: respostaHeaders,
        });
    } catch (erro) {
        if (erro instanceof Error && erro.name === "TimeoutError") {
            return NextResponse.json(
                {
                    ok: false,
                    erro: "O servidor demorou a responder. Repita a confirmação para retomar a operação.",
                },
                { status: 504 }
            );
        }
        return NextResponse.json(
            { ok: false, erro: "Erro ao consultar o backend." },
            { status: 502 }
        );
    }
}

export const GET = encaminhar;
export const POST = encaminhar;
export const PATCH = encaminhar;
