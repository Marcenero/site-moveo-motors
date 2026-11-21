import assert from "node:assert/strict";
import test from "node:test";

// Substitui os únicos valores consultados pelo sanitizador antes do import.
for (const nome of ["SUPABASE_SERVICE_ROLE_KEY", "DATABASE_URL", "DIRECT_URL", "JWT_SECRET", "SENTRY_AUTH_TOKEN"]) {
    process.env[nome] = `valor-sintetico-${nome}`;
}
const { sanitizarDados } = await import("../src/services/sentrySanitizer.ts");
const { logError } = await import("../src/services/logger.ts");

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

test("documenta limite: email em texto livre não é removido pelo sanitizador atual", () => {
    assert.equal(sanitizarDados("contato pessoa@example.invalid"), "contato pessoa@example.invalid");
});
