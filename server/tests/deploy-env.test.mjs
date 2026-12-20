import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// O Next.js resolve imports relativos sem extensão; reproduzimos isso só para os módulos client testados.
registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier.startsWith(".") && context.parentURL?.includes("/client/")) {
            const source = new URL(specifier + ".ts", context.parentURL);
            if (existsSync(fileURLToPath(source))) return nextResolve(source.href, context);
        }

        return nextResolve(specifier, context);
    },
});

const { getDeployEnvironment, getPublicUrl, isPublicDeploy } = await import("../../client/src/lib/deploy.ts");
const { getApiUrl, getSiteUrl } = await import("../../client/src/lib/env.server.ts");
const { getCorsOrigins } = await import("../src/services/corsOrigins.ts");

const keys = ["NODE_ENV", "NEXT_PUBLIC_DEPLOY_ENV", "NEXT_PUBLIC_SITE_URL", "NEXT_PUBLIC_API_URL",
    "API_URL", "VERCEL_ENV", "VERCEL_URL", "VERCEL_BRANCH_URL", "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_IMAGE_STORAGE_URL", "MOVEO_LOCAL_IMAGE_OPTIMIZER"];

async function withEnv(values, fn) {
    const previous = Object.fromEntries(keys.map(key => [key, process.env[key]]));
    
    try {
        for (const key of keys) delete process.env[key];
        Object.assign(process.env, values);
        await fn();
    } 
    finally {
        for (const key of keys) {
            if (previous[key] === undefined) delete process.env[key];
            else process.env[key] = previous[key];
        }
    }
}

test("modo de deploy explícito e independente de NODE_ENV e Vercel", async () => {
    assert.equal(getDeployEnvironment("", "development"), "development");
    assert.throws(() => getDeployEnvironment("", "production"), /NEXT_PUBLIC_DEPLOY_ENV/);
    assert.throws(() => getDeployEnvironment("typo", "development"));
    
    for (const mode of ["development", "staging", "production"]) {
        await withEnv({ NODE_ENV: "production", NEXT_PUBLIC_DEPLOY_ENV: mode, VERCEL_ENV: "preview" }, () => {
            assert.equal(getDeployEnvironment(), mode);
            assert.equal(isPublicDeploy(), mode === "production");
        });
    }
});

test("URLs locais, públicas e internas são distintas; Vercel não é fallback", async () => {
    await withEnv({ NODE_ENV: "production", NEXT_PUBLIC_DEPLOY_ENV: "development" }, () => {
        assert.equal(getSiteUrl(), "http://localhost:3000");
        assert.equal(getApiUrl(), "http://localhost:3001");
    });

    for (const mode of ["staging", "production"]) {
        await withEnv({ NODE_ENV: "production", NEXT_PUBLIC_DEPLOY_ENV: mode, VERCEL_URL: "preview.vercel.app" }, () => {
            assert.throws(getSiteUrl, /NEXT_PUBLIC_SITE_URL/);
            assert.throws(getApiUrl, /NEXT_PUBLIC_API_URL/);
            assert.throws(() => getPublicUrl("http://localhost:3001", "URL", ""), /HTTPS/);
            assert.throws(() => getPublicUrl("https://user:pass@example.com", "URL", ""), /URL/);
            assert.throws(() => getPublicUrl("https://example.com/path", "URL", ""), /URL/);
            process.env.NEXT_PUBLIC_SITE_URL = "https://site.example.com/";
            process.env.NEXT_PUBLIC_API_URL = "https://api.example.com/";
            assert.equal(getSiteUrl(), "https://site.example.com");
            assert.equal(getApiUrl(), "https://api.example.com");
            process.env.API_URL = "http://backend:3001";
            assert.equal(getApiUrl(), "http://backend:3001");
        });
    }
});

test("CORS permite apenas origens exatas e normalizadas", () => {
    assert.deepEqual(getCorsOrigins(undefined, "development"), ["http://localhost:3000"]);
    assert.deepEqual(getCorsOrigins("https://site.example.com/, https://preview.example.com, https://site.example.com", "production"),
        ["https://site.example.com", "https://preview.example.com"]);
    
    for (const invalid of [undefined, "*", "https://*.example.com", "https://example.com/path", "http://example.com", "https://user:pass@example.com"]) {
        assert.throws(() => getCorsOrigins(invalid, "production"), /FRONTEND_URL/);
    }
});

test("robots, sitemap e headers do Next seguem a matriz", async () => {
    for (const mode of ["development", "staging", "production"]) {
        await withEnv({
            NODE_ENV: "production", NEXT_PUBLIC_DEPLOY_ENV: mode,
            NEXT_PUBLIC_SITE_URL: "https://site.example.com", NEXT_PUBLIC_API_URL: "https://api.example.com",
            NEXT_PUBLIC_SUPABASE_URL: "https://storage.example.com",
            VERCEL_ENV: mode === "production" ? "preview" : "production",
        }, async () => {
            const { default: robots } = await import("../../client/src/app/robots.ts");
            const { default: sitemap } = await import("../../client/src/app/sitemap.ts");
            const { default: config } = await import(`../../client/next.config.ts?mode=${mode}`);
            const rules = robots();
            const headers = await config.headers();
            const global = headers.find(entry => entry.source === "/(.*)");
            const admin = headers.find(entry => entry.source === "/admin/:path*");
            assert.equal(global.headers.some(h => h.key === "X-Robots-Tag"), mode !== "production");
            assert.match(admin.headers.find(h => h.key === "X-Robots-Tag").value, /noindex/);
            assert.equal(rules.sitemap, mode === "production" ? "https://site.example.com/sitemap.xml" : undefined);
            assert.equal(rules.rules.disallow === "/", mode !== "production");
            assert.equal(config.images.remotePatterns[0].hostname, "storage.example.com");
            assert.equal(config.images.dangerouslyAllowLocalIP, undefined);
            const originalFetch = globalThis.fetch;
            globalThis.fetch = async () => {
                assert.equal(mode, "production");
                return new Response(JSON.stringify([]), { status: 200 });
            };

            try {
                const urls = await sitemap();
                assert.equal(urls.length, mode === "production" ? 6 : 0);
                assert.ok(urls.every(item => item.url.startsWith("https://site.example.com") && !item.url.includes("/admin")));
            } 
            finally { globalThis.fetch = originalFetch; }
        });
    }
});

test("opção de otimização de Storage em loopback exige next dev e finalidade local", async () => {
    await withEnv({
        NODE_ENV: "development", NEXT_PUBLIC_DEPLOY_ENV: "development",
        NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321", MOVEO_LOCAL_IMAGE_OPTIMIZER: "true",
    }, async () => {
        const { default: config } = await import("../../client/next.config.ts?mode=local");
        assert.equal(config.images.dangerouslyAllowLocalIP, true);
        assert.equal(config.images.maximumRedirects, 0);
        assert.equal(config.images.remotePatterns[0].hostname, "127.0.0.1");
        assert.equal(config.images.remotePatterns[0].pathname, "/storage/v1/object/public/Imagens/**");
        const headers = await config.headers();
        const policy = headers[0].headers.find(h => h.key === "Content-Security-Policy-Report-Only").value;
        assert.match(policy, /http:\/\/localhost:3001/);
        assert.match(policy, /http:\/\/127\.0\.0\.1:54321/);
    });
});