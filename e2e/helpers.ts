import { expect, type Page, type BrowserContext } from "@playwright/test";

export const site = "http://127.0.0.1:4300";
export const api = "http://127.0.0.1:4301";
export const auth = "http://127.0.0.1:55421";
export const mailpit = "http://127.0.0.1:55424";

export async function bloquearRedeExterna(context: BrowserContext) {
    await context.route("**/*", async route => {
        const url = new URL(route.request().url());
        // Não deixar o otimizador do Next encaminhar imagens remotas externas.
        const source = url.pathname === "/_next/image" ? url.searchParams.get("url") : null;
        if (source && /^https?:/i.test(source)) {
            const image = new URL(source);
            if (!["127.0.0.1", "localhost"].includes(image.hostname)
                || !["4301", "55421"].includes(image.port)) {
                await route.abort();
                return;
            }
        }
        if (["http:", "https:"].includes(url.protocol) &&
            (!["127.0.0.1", "localhost"].includes(url.hostname) || !["4300", "4301", "55421", "55424"].includes(url.port))) {
            await route.abort();
        } else await route.continue();
    });
}

export async function rejeitarCookies(page: Page) {
    const button = page.getByRole("button", { name: "Rejeitar não essenciais" });
    if (await button.isVisible()) await button.click();
}

type Email = { ID: string; To: { Address: string }[] };

export async function login(page: Page, email: string) {
    const before = await fetch(`${mailpit}/api/v1/messages`).then(r => r.json()) as { messages: Email[] };
    const previous = new Set(before.messages.map(m => m.ID));
    await page.goto("/admin/login");
    await rejeitarCookies(page);
    await page.getByRole("textbox", { name: "Email" }).fill(email);
    await page.getByRole("button", { name: "Enviar Magic Link" }).click();
    await expect(page.getByRole("status")).toContainText("receberá um link");

    let link = "";
    await expect.poll(async () => {
        const data = await fetch(`${mailpit}/api/v1/messages`).then(r => r.json()) as { messages: Email[] };
        const mensagem = data.messages.find(m => !previous.has(m.ID) && m.To.some(t => t.Address === email));
        if (!mensagem) return false;
        const detalhes = await fetch(`${mailpit}/api/v1/message/${mensagem.ID}`).then(r => r.json()) as { HTML: string };
        for (const match of detalhes.HTML.matchAll(/href=["']([^"']+)["']/g)) {
            const candidate = match[1].replaceAll("&amp;", "&");
            let url: URL;
            try { url = new URL(candidate); } catch { continue; }
            if (["127.0.0.1", "localhost"].includes(url.hostname) && url.protocol === "http:" &&
                url.port === "55421" && url.pathname === "/auth/v1/verify") {
                link = candidate;
                return true;
            }
        }
        return false;
    }, { timeout: 45_000 }).toBe(true);
    // O browser que solicitou o magic link preserva o cookie PKCE.
    await page.goto(link);
}