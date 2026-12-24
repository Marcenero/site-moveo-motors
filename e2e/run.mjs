// Runner hermético: cria um Supabase novo; não aceita URLs/chaves de fora.
import { spawn, spawnSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:net";
import { createServer as createHttpServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import sharp from "sharp";

const root = fileURLToPath(new URL("../", import.meta.url));
const site = "http://127.0.0.1:4300";
const api = "http://127.0.0.1:4301";
const localStorageUrl = "http://127.0.0.1:55421";
const adminEmail = "admin-e2e@example.test";
const comumEmail = "visitante-e2e@example.test";
const publicOnly = process.argv.includes("--public");
const processes = [];
const fixture = JSON.parse(await readFile(join(root, "client/tests/fixtures/veiculos.json"), "utf8"));
const temp = await mkdtemp(join(tmpdir(), "moveo-e2e-"));
let supabaseStarted = false;
let fixtureServer;
let interrupted = false;

// Herdar apenas variáveis de execução do SO. Configuração de app e segredos
// da sessão não são encaminhados. Logs da CLI com chaves ficam suprimidos.
const envOS = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    /^(PATH|Path|HOME|USERPROFILE|USER|LOGNAME|SYSTEMROOT|SystemRoot|WINDIR|TEMP|TMP|TMPDIR|COMSPEC|APPDATA|LOCALAPPDATA|PROGRAMDATA|PROGRAMFILES|PROGRAMFILES\(X86\)|CI|TERM|LANG|LC_.*|HTTPS?_PROXY|NO_PROXY|NODE_EXTRA_CA_CERTS|SSL_CERT_FILE|PLAYWRIGHT_BROWSERS_PATH)$/i.test(key),
));
const env = {
    ...envOS,
    NEXT_TELEMETRY_DISABLED: "1",
    NEXT_PUBLIC_DEPLOY_ENV: "development",
    NEXT_PUBLIC_SITE_URL: site,
    NEXT_PUBLIC_API_URL: api,
    API_URL: api,
    BACKEND_INTERNAL_URL: api,
    FRONTEND_URL: site,
    NEXT_PUBLIC_SUPABASE_URL: localStorageUrl,
    NEXT_PUBLIC_IMAGE_STORAGE_URL: localStorageUrl,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "placeholder-e2e",
    SUPABASE_URL: localStorageUrl,
    SUPABASE_SERVICE_ROLE_KEY: "",
    SENTRY_DSN: "",
    SENTRY_AUTH_TOKEN: "",
    NEXT_PUBLIC_GA_MEASUREMENT_ID: "",
    NEXT_PUBLIC_META_PIXEL_ID: "",
    INTERNAL_AUTH_SECRET: randomBytes(32).toString("base64"),
    ADMIN_EMAILS: adminEmail,
    MOVEO_LOCAL_IMAGE_OPTIMIZER: "true",
    LIMPEZA_IMAGENS_AUTOMATICA: "false",
};
const npmCli = process.env.npm_execpath;
if (!npmCli) throw new Error("Execute pelo script npm run test:e2e.");

function run(command, args, { cwd = root, env: runEnv = env, quiet = false } = {}) {
    const result = spawnSync(command, args, {
        cwd, env: runEnv, encoding: "utf8",
        stdio: quiet ? ["ignore", "pipe", "pipe"] : "inherit",
        windowsHide: true,
        maxBuffer: 16 * 1024 * 1024,
    });
    
    if (result.error || result.status !== 0) {
        // Não imprimir a saída de status/start (contém chaves locais).
        throw new Error(`Falha em ${command === process.execPath ? args[0] : command} (código ${result.status ?? "indisponível"}).`);
    }

    return result.stdout;
}

function start(command, args, cwd, childEnv) {
    const child = spawn(command, args, {
        cwd, env: childEnv, stdio: "inherit", windowsHide: true,
        detached: process.platform !== "win32",
    });
    processes.push(child);
    return child;
}

function npm(args, options) {
    return run(process.execPath, [npmCli, ...args], options);
}

async function checkPort(port) {
    await new Promise((resolve, reject) => {
        const probe = createServer();
        probe.once("error", () => reject(new Error(`Porta ${port} ocupada. Nenhum serviço existente será usado.`)));
        probe.listen(port, "127.0.0.1", () => probe.close(resolve));
    });
}

async function ready(url, child, deadline = 120000) {
    const until = Date.now() + deadline;
    while (Date.now() < until) {
        if (child && (child.exitCode !== null || child.signalCode)) {
            throw new Error("O processo terminou antes de ficar pronto.");
        }

        try {
            if ((await fetch(url, { signal: AbortSignal.timeout(5000) })).ok) return;
        } 
        catch { /* inicialização */ }
        
        await delay(500);
    }
    throw new Error(`Tempo de inicialização excedido: ${url}`);
}

async function noEnvFiles() {
    for (const folder of [root, join(root, "client"), join(root, "server")]) {
        const files = await readdir(folder);
        
        if (files.some(name => /^\.env(?:\..+)?$/.test(name) && !/\.(example|sample|template)$/.test(name))) {
            throw new Error("Use um worktree limpo sem .env reais para executar E2E.");
        }
    }
}

async function png(color) {
    return sharp({ create: { width: 80, height: 60, channels: 3, background: color } }).png().toBuffer();
}

function localUrl(value, port, db = false) {
    const url = new URL(value);
    
    if (!["localhost", "127.0.0.1"].includes(url.hostname) || url.port !== String(port)
        || (db ? !["postgresql:", "postgres:"].includes(url.protocol) || url.pathname !== "/postgres" : url.protocol !== "http:")) {
        throw new Error("A CLI não retornou o endereço descartável esperado.");
    }

    return url;
}

async function seedReal() {
    console.log("Preparando Supabase local isolado...");
    const folder = join(temp, "supabase");
    await mkdir(folder);
    const template = await readFile(join(root, "e2e/supabase.toml"), "utf8");
    await writeFile(join(folder, "config.toml"), template.replace("MOVEOSYNTHETIC", `moveo-e2e-${randomUUID().slice(0, 8)}`));
    run("docker", ["info"], { env: envOS, quiet: true });
    run("supabase", ["--version"], { env: envOS, quiet: true });
    // Também tentar parar se o start falhar após criar parte dos containers.
    supabaseStarted = true;
    run("supabase", ["start", "--workdir", temp], { cwd: temp, env: envOS, quiet: true });
    const status = JSON.parse(run("supabase", ["status", "--output", "json", "--workdir", temp], {
        cwd: temp, env: envOS, quiet: true,
    }));
    const db = localUrl(status.DB_URL, 55422, true);
    localUrl(status.API_URL, 55421);
    
    if (!status.ANON_KEY || !status.SERVICE_ROLE_KEY) throw new Error("Chaves da stack local ausentes.");

    const scopedEnv = {
        ...env,
        DATABASE_URL: db.href,
        DIRECT_URL: db.href,
        SUPABASE_SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: status.ANON_KEY,
    };

    npm(["run", "build:server"], { env: scopedEnv });
    npm(["exec", "-w", "server", "--", "prisma", "migrate", "deploy"], { env: scopedEnv });

    const sb = createClient(localStorageUrl, status.SERVICE_ROLE_KEY, {
        auth: { persistSession: false, autoRefreshToken: false },
    });

    for (const email of [adminEmail, comumEmail]) {
        const { error } = await sb.auth.admin.createUser({
            email, password: randomBytes(24).toString("hex"), email_confirm: true,
        });
        if (error) throw new Error("Não foi possível criar usuário sintético: " + error.message);
    }
    const bucket = await sb.storage.createBucket("Imagens", { public: true });
    
    if (bucket.error) throw new Error("Não foi possível criar o bucket sintético: " + bucket.error.message);
    
    const { PrismaClient } = await import("../server/dist/generated/prisma/client.js");
    const { PrismaPg } = await import("@prisma/adapter-pg");
    const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: db.href }) });
    
    try {
        for (const v of fixture) {
            const { id: _id, imagens, vendido: _vendido, data_venda: _data, ...dados } = v;
            const urls = [];
            for (const [i, imagem] of imagens.entries()) {
                const path = `fixtures/${imagem.id}.png`;
                const uploaded = await sb.storage.from("Imagens").upload(path, await png(i ? "#2255aa" : "#aa3322"), { contentType: "image/png" });
                if (uploaded.error) throw new Error("Não foi possível enviar imagem sintética: " + uploaded.error.message);
                urls.push({ ordem: i, url: sb.storage.from("Imagens").getPublicUrl(path).data.publicUrl });
            }
            await prisma.veiculo.create({ data: { ...dados, imagens: { create: urls } } });
        }
    } 
    finally {
        await prisma.$disconnect();
    }
    return scopedEnv;
}

async function seedPublicMock() {
    const png1 = await png("#aa3322");
    const png2 = await png("#2255aa");
    // O próprio Next renderiza os detalhes. Só a API pública é simulada.
    const lista = fixture.map(v => ({
        ...v,
        imagens: v.imagens.map((img, i) => ({ ...img, url: `${api}/storage/v1/object/public/Imagens/${i + 1}.png` })),
    }));
    fixtureServer = createHttpServer((req, res) => {
        res.setHeader("Access-Control-Allow-Origin", site);
        
        if (req.method !== "GET") { res.writeHead(405).end(); return; }
        if (req.url === "/veiculos") {
            res.writeHead(200, { "Content-Type": "application/json" });
            res.end(JSON.stringify({ ok: true, total: lista.length, veiculos: lista }));
        } 
        else if (/^\/veiculos\/\d+$/.test(req.url ?? "")) {
            const v = lista.find(item => item.id === Number(req.url.split("/").pop()));
            res.writeHead(v ? 200 : 404, { "Content-Type": "application/json" });
            res.end(JSON.stringify(v ? { ok: true, veiculo: v } : { ok: false }));
        } 
        else if (req.url?.startsWith("/storage/v1/object/public/Imagens/")) {
            res.writeHead(200, { "Content-Type": "image/png" }).end(req.url.endsWith("1.png") ? png1 : png2);
        } 
        else res.writeHead(404).end();
    });
    await new Promise((resolve, reject) => fixtureServer.once("error", reject).listen(4301, "127.0.0.1", resolve));
}

async function shutdown() {
    for (const child of processes.reverse()) {
        if (!child.pid || child.exitCode !== null) continue;
        
        try {
            if (process.platform === "win32") spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
            else process.kill(-child.pid, "SIGTERM");
        } 
        catch { /* processo já finalizado */ }
        await Promise.race([new Promise(resolve => child.once("exit", resolve)), delay(3000)]);
        
        if (child.exitCode === null && process.platform !== "win32") {
            try { process.kill(-child.pid, "SIGKILL"); } catch { /* encerrado */ }
        }
    }
    fixtureServer?.closeAllConnections();
    fixtureServer?.close();

    if (supabaseStarted) {
        try {
            run("supabase", ["stop", "--no-backup", "--workdir", temp], { cwd: temp, env: envOS, quiet: true });
        } 
        catch {
            console.error("A stack temporária não pôde ser encerrada: " + temp);
            process.exitCode = 1;
            return;
        }
    }
    await rm(temp, { recursive: true, force: true });
}

for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, () => {
    interrupted = true;
    process.exitCode = 1;
    // Encerra o filho Playwright para desbloquear o fluxo principal.
    processes.at(-1)?.kill();
});

try {
    await noEnvFiles();
    
    for (const port of (publicOnly ? [4300, 4301] : [4300, 4301, 55420, 55421, 55422, 55424])) {
        await checkPort(port);
    }
    let frontendEnv = { ...env };
    
    if (publicOnly) {
        console.log("Modo público: API sintética, sem cobertura de Auth/Storage real.");
        await seedPublicMock();
        frontendEnv.NEXT_PUBLIC_IMAGE_STORAGE_URL = api;
    }
    else {
        const backendEnv = await seedReal();
        const backend = start(process.execPath, [
            "--import", "./dist/instrument.js", "./dist/index.js",
        ], join(root, "server"), { ...backendEnv, PORT: "4301", NODE_ENV: "development" });
        await ready(api + "/health", backend);
        frontendEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY = backendEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    }

    const next = start(process.execPath, [
        join(root, "node_modules/next/dist/bin/next"), "dev", "--hostname", "127.0.0.1", "--port", "4300",
    ], join(root, "client"), frontendEnv);
    await ready(site, next, 180000);

    if (interrupted) throw new Error("Execução interrompida");
    
    const runner = start(process.execPath, [
        join(root, "node_modules/@playwright/test/cli.js"), "test",
        ...(publicOnly ? ["--project=public"] : []),
    ], root, {
        ...envOS,
        MOVEO_E2E_MODE: publicOnly ? "public" : "integrated",
        ...(process.env.MOVEO_E2E_CHROMIUM ? { MOVEO_E2E_CHROMIUM: process.env.MOVEO_E2E_CHROMIUM } : {}),
    });
    const code = await new Promise((resolve, reject) => {
        runner.once("error", reject);
        runner.once("exit", resolve);
    });

    if (code !== 0) process.exitCode = 1;
} 
catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
finally {
    await shutdown();
}