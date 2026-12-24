import { test, expect, type Page } from "@playwright/test";
import sharp from "sharp";
import { api, site, bloquearRedeExterna, login, rejeitarCookies } from "../helpers";

const admin = "admin-e2e@example.test";
const visitante = "visitante-e2e@example.test";
const nome = "Veículo E2E Cadastro";
const nomeEditado = "Veículo E2E Editado";

test.beforeEach(async ({ context }) => {
    await bloquearRedeExterna(context);
});

async function foto(name: string, cor: string) {
    return { name, mimeType: "image/png", buffer: await sharp({
        create: { width: 80, height: 60, channels: 3, background: cor },
    }).png().toBuffer() };
}

async function preencherCadastro(page: Page) {
    for (const [campo, valor] of Object.entries({
        nome, ano: "2022", preco: "55500", km: "31000", cor: "Prata",
        final_placa: "3", cambio: "Manual", motor: "1.0", combustivel: "Flex",
    })) await page.locator(`input[name="${campo}"]`).fill(valor);
    await page.getByPlaceholder("Descrição").fill("Registro de teste isolado");
    await page.locator('input[type="file"]').setInputFiles([
        await foto("primeira.png", "#aa3322"), await foto("segunda.png", "#2255aa"),
    ]);
}

test("usuário sem sessão ou sem autorização não acessa a administração", async ({ page, request }) => {
    await page.goto("/admin/cadastro");
    await expect(page).toHaveURL(/\/admin\/login/);
    const resposta = await request.post(site + "/api/admin/veiculos/operacoes", {
        headers: { Origin: site },
        data: {},
    });
    expect(resposta.status()).toBe(401);
    await login(page, visitante);
    await expect(page).toHaveURL(/\/admin\/login/);
    await page.goto("/admin/disponiveis");
    await expect(page).toHaveURL(/\/admin\/login/);
});

test("login, cadastro com retomada, edição, fotos ordenadas, venda e logout", async ({ page, request }) => {
    await login(page, admin);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole("heading", { name: "Painel administrativo" })).toBeVisible();
    await page.goto("/admin/cadastro");
    await rejeitarCookies(page);
    await preencherCadastro(page);
    await page.getByRole("button", { name: "Mover foto 2 para trás" }).click();
    await page.getByRole("button", { name: "Revisar cadastro" }).click();
    const modal = page.getByRole("dialog");
    await expect(modal).toBeVisible();

    // Uma resposta perdida após upload bem-sucedido força retomada real.
    const upload = "**/api/admin/veiculos/upload-imagens";
    let interrompido = false;
    await page.route(upload, async route => {
        if (interrompido) return route.continue();
        const resposta = await route.fetch();
        if (resposta.ok()) {
            interrompido = true;
            await route.fulfill({ status: 503, json: { ok: false, erro: "Falha sintética de transporte" } });
        } else await route.fulfill({ response: resposta });
    });
    await modal.getByRole("button", { name: "Confirmar cadastro" }).click();
    await expect(modal.getByRole("alert")).toContainText("Falha sintética de transporte");
    expect(interrompido).toBe(true);
    await page.unroute(upload);
    await modal.getByRole("button", { name: "Confirmar cadastro" }).click();
    await expect(page).toHaveURL(/\/admin\/disponiveis/);
    await expect(page.getByRole("heading", { name: nome, exact: true })).toBeVisible();

    const list = await (await request.get(api + "/veiculos")).json();
    const encontrados = list.veiculos.filter((v: { nome: string }) => v.nome === nome);
    expect(encontrados).toHaveLength(1);
    const criado = encontrados[0] as { id: number; imagens: { url: string }[] };
    expect(criado.imagens).toHaveLength(2);
    const capaAntiga = criado.imagens[0].url;
    const segundaAntiga = criado.imagens[1].url;
    for (const imagem of criado.imagens) {
        const response = await request.get(imagem.url);
        expect(response.ok()).toBe(true);
        expect(response.headers()["content-type"]).toContain("image/webp");
    }

    await page.goto(`/admin/editar/${criado.id}`);
    await page.locator('input[name="nome"]').fill(nomeEditado);
    await page.locator('input[name="preco"]').fill("57000");
    await page.getByRole("button", { name: "Mover foto 2 para trás" }).click();
    await page.getByRole("button", { name: "Revisar alterações" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Confirmar alterações" }).click();
    await expect(page).toHaveURL(/\/admin\/disponiveis/);
    const detalhe = await (await request.get(`${api}/veiculos/${criado.id}`)).json();
    expect(detalhe.veiculo.nome).toBe(nomeEditado);
    expect(detalhe.veiculo.preco).toBe(57000);
    expect(detalhe.veiculo.imagens.map((i: { url: string }) => i.url)).toEqual([segundaAntiga, capaAntiga]);
    await page.goto("/estoque");
    await expect(page.getByRole("heading", { name: nomeEditado })).toBeVisible();

    await page.goto("/admin/disponiveis");
    const card = page.getByRole("heading", { name: nomeEditado }).locator("..");
    await card.getByRole("button", { name: "Vendido", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("button", { name: "Confirmar venda" })).toBeDisabled();
    await dialog.getByRole("checkbox").check();
    await dialog.getByRole("button", { name: "Confirmar venda" }).click();
    await expect(page.getByRole("heading", { name: nomeEditado })).toHaveCount(0);
    expect((await request.get(`${api}/veiculos/${criado.id}`)).status()).toBe(404);
    await page.goto("/estoque");
    await expect(page.getByRole("heading", { name: "Fiat E2E Alfa" })).toBeVisible();
    await expect(page.getByRole("heading", { name: nomeEditado })).toHaveCount(0);

    await page.goto("/admin");
    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/admin\/login/);
    await page.goto("/admin/disponiveis");
    await expect(page).toHaveURL(/\/admin\/login/);
});