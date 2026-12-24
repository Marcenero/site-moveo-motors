import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const express = require("express");

function loadModule(relativePath, dependencies, env = {}) {
    const source = readFileSync(new URL(relativePath, import.meta.url), "utf8");
    const code = ts.transpileModule(source, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const module = { exports: {} };
    const context = {
        module,
        exports: module.exports,
        process: { env },
        Buffer,
        URL,
        Headers,
        AbortSignal,
        Response,
        require(name) {
            if (Object.hasOwn(dependencies, name)) return dependencies[name];
            throw new Error(`Dependência não simulada: ${name}`);
        },
    };
    vm.runInNewContext(code, context, { filename: relativePath });
    return module.exports;
}

function response() {
    return {
        statusCode: 200,
        status(code) {
            this.statusCode = code;
            return this;
        },
        json(body) {
            this.body = body;
            return this;
        },
        locals: {},
    };
}

test("rota de auditoria mantém leitura protegida e não registra POST de login", async () => {
    const previous = [{ id: 1n, acao: "ADMIN_LOGIN", adminId: "admin-sintetico" }];
    const prisma = {
        logAuditoria: { findMany: () => previous, count: () => previous.length },
        $transaction: async (queries) => queries,
    };
    const auth = () => {};
    const router = loadModule("../src/routes/audit.ts", {
        express,
        "../middlewares/exigirAdmin.js": { exigirAdmin: auth },
        "../services/monitoring.js": { capturarErro() {} },
        "../services/logger.js": { logError() {} },
        "../services/prisma.js": { prisma },
    }).default;
    assert.equal(
        router.stack.some((layer) => layer.route?.path === "/login" && layer.route.methods.post),
        false
    );
    const route = router.stack.find(
        (layer) => layer.route?.path === "/" && layer.route.methods.get
    ).route;
    assert.equal(route.stack[0].handle, auth);
    const res = response();
    await route.stack[1].handle({ query: {} }, res);
    assert.equal(res.body.logs[0].acao, "ADMIN_LOGIN");
    assert.equal(res.body.logs[0].id, "1");
    assert.equal(previous.length, 1);
});

test("proxy recusa o antigo endpoint e preserva autorização e rotas de veículos", async () => {
    let state = {
        autorizado: true,
        usuario: { id: "admin-sintetico", email: "admin@example.invalid" },
    };
    let forwarded = 0;
    let options;
    let backendStatus = 200;
    let backendHeaders = new Headers();
    class SignJWT {
        setProtectedHeader() {
            return this;
        }
        setSubject() {
            return this;
        }
        setIssuer() {
            return this;
        }
        setAudience() {
            return this;
        }
        setIssuedAt() {
            return this;
        }
        setExpirationTime() {
            return this;
        }
        async sign() {
            return "token-sintetico";
        }
    }
    class NextResponse {
        constructor(body, options) {
            this.body = body;
            this.status = options.status;
            this.headers = options.headers;
        }

        static json(body, options) {
            return new NextResponse(body, options);
        }
    }
    const env = {
        BACKEND_INTERNAL_URL: "https://backend.example.invalid",
        INTERNAL_AUTH_SECRET: Buffer.alloc(32).toString("base64"),
        NEXT_PUBLIC_SITE_URL: "https://site.example.invalid",
    };
    const code = readFileSync(
        new URL("../../client/src/app/api/admin/[...path]/route.ts", import.meta.url),
        "utf8"
    );
    const js = ts.transpileModule(code, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText;
    const module = { exports: {} };
    const deps = {
        "next/server": { NextResponse },
        jose: { SignJWT },
        "../../../../lib/auth/admin": { verificarAdmin: async () => state },
    };
    vm.runInNewContext(js, {
        module,
        exports: module.exports,
        process: { env },
        Buffer,
        URL,
        Headers,
        AbortSignal,
        require: (name) => deps[name],
        fetch: async (_destino, init) => {
            forwarded++;
            options = init;
            return {
                status: backendStatus,
                body: null,
                headers: backendHeaders,
            };
        },
    });
    const request = {
        method: "POST",
        headers: new Headers({ origin: "https://site.example.invalid" }),
        nextUrl: new URL("https://site.example.invalid/api/admin"),
        arrayBuffer: async () => new ArrayBuffer(0),
    };
    const call = (path) => module.exports.POST(request, { params: Promise.resolve({ path }) });
    assert.equal((await call(["audit", "login"])).status, 404);
    assert.equal(forwarded, 0);
    state = { autorizado: false, motivo: "unauthenticated" };
    assert.equal((await call(["veiculos"])).status, 401);
    state = { autorizado: false, motivo: "forbidden" };
    assert.equal((await call(["veiculos"])).status, 403);
    state = {
        autorizado: true,
        usuario: { id: "admin-sintetico", email: "admin@example.invalid" },
    };
    assert.equal((await call(["veiculos"])).status, 200);
    assert.equal(forwarded, 1);

    request.body = new ReadableStream();
    request.arrayBuffer = async () => {
        throw new Error("upload deve usar streaming");
    };
    request.headers.set("x-operacao-id", "11111111-1111-4111-8111-111111111111");
    request.headers.set("x-foto-id", "22222222-2222-4222-8222-222222222222");
    request.headers.set("authorization", "credencial-não-confiável");
    assert.equal((await call(["veiculos", "upload-imagens"])).status, 200);
    assert.equal(options.body, request.body);
    assert.equal(options.duplex, "half");
    assert.equal(options.headers.get("authorization"), "Bearer token-sintetico");
    assert.equal(options.headers.get("x-operacao-id"), request.headers.get("x-operacao-id"));
    assert.equal(options.headers.get("x-foto-id"), request.headers.get("x-foto-id"));

    backendStatus = 429;

    backendHeaders = new Headers({
        "Retry-After": "42",
        RateLimit: '"upload"; r=0; t=42',
        "RateLimit-Policy": '"upload"; q=120; w=900',
    });

    const limitado = await call(["veiculos", "upload-imagens"]);

    assert.equal(limitado.status, 429);

    assert.equal(limitado.headers.get("Retry-After"), "42");

    assert.equal(limitado.headers.get("RateLimit"), backendHeaders.get("RateLimit"));

    assert.equal(limitado.headers.get("RateLimit-Policy"), backendHeaders.get("RateLimit-Policy"));

    assert.equal(limitado.headers.get("Cache-Control"), "no-store");

    backendStatus = 200;
    backendHeaders = new Headers();

    request.nextUrl = new URL("http://host-interno.example.invalid/api/admin");
    request.headers.set("host", "site.example.invalid");
    request.headers.set("sec-fetch-site", "same-origin");
    assert.equal((await call(["veiculos", "upload-imagens"])).status, 200);
    request.headers.set("sec-fetch-site", "cross-site");
    assert.equal((await call(["veiculos", "upload-imagens"])).status, 403);
    request.headers.set("sec-fetch-site", "same-origin");
    request.headers.set("host", "outro.example.invalid");
    assert.equal((await call(["veiculos", "upload-imagens"])).status, 403);
});

test("callback continua trocando código sintético e tratando falha de autenticação", async () => {
    let error = null;
    let exchanges = 0;
    const callback = loadModule("../../client/src/app/auth/callback/route.ts", {
        "../../../lib/auth/server": {
            createClient: async () => ({
                auth: {
                    exchangeCodeForSession: async () => {
                        exchanges++;
                        return { error };
                    },
                },
            }),
        },
    });
    const request = { nextUrl: new URL("http://localhost:3000/auth/callback?code=sintetico") };
    const sucesso = await callback.GET(request);
    assert.equal(sucesso.status, 307);
    assert.equal(sucesso.headers.get("location"), "/admin");
    assert.equal(sucesso.headers.get("cache-control"), "no-store");
    error = new Error("falha sintética");
    assert.equal((await callback.GET(request)).headers.get("location"), "/admin/login?error=auth");
    assert.equal(exchanges, 2);
});

test("middleware mantém a validação da credencial interna e da lista de administradores", async () => {
    const jwtVerify = async (token) => {
        if (token === "invalido") throw new Error("credencial sintética inválida");
        return {
            payload: {
                sub: "usuario-sintetico",
                email: token === "admin" ? "ADMIN@example.invalid" : "outro@example.invalid",
            },
        };
    };
    const { exigirAdmin } = loadModule(
        "../src/middlewares/exigirAdmin.ts",
        { jose: { jwtVerify } },
        {
            ADMIN_EMAILS: "admin@example.invalid",
            INTERNAL_AUTH_SECRET: Buffer.alloc(32).toString("base64"),
        }
    );
    async function check(authorization) {
        const res = response();
        let called = false;
        await exigirAdmin({ headers: { authorization } }, res, () => {
            called = true;
        });
        return { res, called };
    }
    assert.equal((await check(undefined)).res.statusCode, 401);
    assert.equal((await check("Bearer invalido")).res.statusCode, 401);
    assert.equal((await check("Bearer outro")).res.statusCode, 403);
    const accepted = await check("Bearer admin");
    assert.equal(accepted.called, true);
    assert.equal(accepted.res.locals.usuario.id, "usuario-sintetico");
});
