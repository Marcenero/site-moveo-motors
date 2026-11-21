import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";

// Substitui os únicos valores consultados pelo sanitizador antes do import.
for (const nome of ["SUPABASE_SERVICE_ROLE_KEY", "DATABASE_URL", "DIRECT_URL", "JWT_SECRET", "INTERNAL_AUTH_SECRET", "SENTRY_AUTH_TOKEN"]) {
    process.env[nome] = `valor-sintetico-${nome}`;
}
const { sanitizarDados } = await import("../src/services/sentrySanitizer.ts");
const { logError } = await import("../src/services/logger.ts");
const { logError: logErrorCliente } = await import("../../client/src/lib/logger.ts");

test("sanitiza chaves sensíveis, bearer e segredo sintético em estruturas aninhadas", () => {
    const resultado = sanitizarDados({
        email: "pessoa@example.invalid",
        headers: { authorization: "Bearer token-sintetico" },
        entries: [{ message: "Bearer token-sintetico token=abc valor-sintetico-DATABASE_URL" }],
    });
    assert.equal(resultado.email, "[REDACTED]");
    assert.equal(resultado.headers.authorization, "[REDACTED]");
    assert.equal(resultado.entries[0].message, "Bearer [REDACTED] token=[REDACTED] [REDACTED]");
});

test("logger não inclui mensagem ou stack do erro sintético", () => {
    const original = console.error;
    let saida;
    try {
        console.error = (mensagem) => { saida = mensagem; };
        logError("erro_sintetico", new Error("pessoa@example.invalid token-secreto-sintetico"), { component: "teste" });
    } finally {
        console.error = original;
    }
    const registro = JSON.parse(saida);
    assert.equal(registro.errorName, "Error");
    assert.equal(registro.component, "teste");
    assert.doesNotMatch(saida, /pessoa@example\.invalid|token-secreto-sintetico/);
});

test("protege email, código e segredo interno em texto livre sem remover o contexto", () => {
    const texto = "falha contato pessoa@example.invalid ?code=codigo-sintetico valor-sintetico-INTERNAL_AUTH_SECRET";
    assert.equal(sanitizarDados(texto), "falha contato [REDACTED] ?code=[REDACTED] [REDACTED]");
    assert.deepEqual(sanitizarDados({ code_verifier: "verificador-sintetico", status: 500 }), {
        code_verifier: "[REDACTED]", status: 500,
    });
});

test("sanitiza evento e breadcrumb sintéticos sem eliminar tags e stack técnico", () => {
    const resultado = sanitizarDados({
        exception: { values: [{ type: "Error", value: "falha pessoa@example.invalid Bearer token-sintetico", stacktrace: { frames: [{ filename: "rotas.ts", lineno: 123 }] } }] },
        breadcrumbs: [{ message: "callback ?code=codigo-sintetico", data: { cookie: "sessao-sintetica" } }],
        tags: { component: "database", operation: "cadastrar_veiculo" },
    });
    assert.equal(resultado.exception.values[0].value, "falha [REDACTED] Bearer [REDACTED]");
    assert.equal(resultado.exception.values[0].stacktrace.frames[0].filename, "rotas.ts");
    assert.equal(resultado.breadcrumbs[0].message, "callback ?code=[REDACTED]");
    assert.equal(resultado.breadcrumbs[0].data.cookie, "[REDACTED]");
    assert.equal(resultado.tags.operation, "cadastrar_veiculo");
});

test("logger do navegador mantém evento e operação sem mensagem ou objeto de erro", () => {
    const original = console.error;
    let saida;
    try {
        console.error = (mensagem) => { saida = mensagem; };
        const erro = new Error("pessoa@example.invalid Bearer token-sintetico");
        erro.response = { cookie: "sessao-sintetica" };
        logErrorCliente("vehicle_sale_confirmation_failed", erro, { component: "vehicle_actions", operation: "confirmar_venda" });
    } finally {
        console.error = original;
    }
    const registro = JSON.parse(saida);
    assert.equal(registro.event, "vehicle_sale_confirmation_failed");
    assert.equal(registro.operation, "confirmar_venda");
    assert.equal(registro.errorName, "Error");
    assert.doesNotMatch(saida, /pessoa@example\.invalid|token-sintetico|sessao-sintetica/);
});

test("hooks configurados no Sentry aplicam o sanitizador a eventos e breadcrumbs", () => {
    const require = createRequire(import.meta.url);
    const ts = require("typescript");
    const source = readFileSync(new URL("../src/instrument.ts", import.meta.url), "utf8");
    const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
    let config;
    const modules = {
        "dotenv/config": {},
        "@sentry/node": { init: (options) => { config = options; } },
        "./services/sentrySanitizer.js": { sanitizarDados },
    };
    vm.runInNewContext(code, { exports: {}, process: { env: { NODE_ENV: "test" } }, require: (name) => modules[name] });
    assert.equal(config.beforeSend({ message: "falha pessoa@example.invalid" }).message, "falha [REDACTED]");
    assert.equal(config.beforeBreadcrumb({ message: "?code=codigo-sintetico" }).message, "?code=[REDACTED]");
});
