import { test, expect } from "@playwright/test";

import {
    api,
    bloquearRedeExterna,
    rejeitarCookies,
} from "../helpers";

test.beforeEach(async ({ context }) => {
    await bloquearRedeExterna(context);
});

test("destaques, estoque, filtros, ordenação e detalhes", async ({
    page,
}) => {
    await page.goto("/");

    await rejeitarCookies(page);

    await expect(
        page.getByRole("heading", {
            name: "Fiat E2E Alfa",
        }),
    ).toBeVisible();

    await page.goto("/estoque");

    const cards = page
        .getByRole("main")
        .getByRole("heading", { level: 3 });

    await expect(cards).toHaveCount(3);

    await page
        .getByRole("main")
        .getByRole("combobox")
        .selectOption("preco-asc");

    await expect(cards).toHaveText([
        "Fiat E2E Alfa",
        "Fiat E2E Gama",
        "Honda E2E Beta",
    ]);

    await page
        .getByRole("searchbox", { name: "Busca" })
        .fill("alfa");

    await expect(cards).toHaveText(["Fiat E2E Alfa"]);

    await page
        .getByRole("link")
        .filter({
            has: page.getByRole("heading", {
                name: "Fiat E2E Alfa",
            }),
        })
        .click();

    await expect(page).toHaveURL(
        /\/estoque\/fiat-e2e-alfa-2020-\d+$/,
    );

    await expect(
        page.getByRole("heading", { level: 1 }),
    ).toContainText("Fiat E2E Alfa");

    await expect(
        page.getByText("Descrição sintética Alfa"),
    ).toBeVisible();

    await page.getByRole("button", {
        name: "Próxima imagem",
    }).click();

    await expect(
        page.getByText("2 / 2", { exact: true }),
    ).toBeVisible();
});

test("indisponibilidade da API e recuperação", async ({
    page,
}) => {
    const pattern = `${api}/veiculos`;

    const falha = async (
        route: import("@playwright/test").Route,
    ) => {
        await route.fulfill({
            status: 503,
            headers: {
                "Access-Control-Allow-Origin":
                    "http://127.0.0.1:4300",
            },
            json: { ok: false },
        });
    };

    await page.route(pattern, falha);

    await page.goto("/estoque");

    await rejeitarCookies(page);

    await expect(
        page.getByRole("alert").filter({
            hasText: "Estoque temporariamente indisponível",
        }),
    ).toBeVisible();

    await page.unroute(pattern, falha);

    await page.getByRole("button", {
        name: "Tentar novamente",
    }).click();

    await expect(
        page.getByRole("heading", {
            name: "Fiat E2E Alfa",
        }),
    ).toBeVisible();
});

test("estoque mobile e abertura dos filtros", async ({
    page,
}) => {
    await page.setViewportSize({
        width: 390,
        height: 844,
    });

    await page.goto("/estoque");

    await rejeitarCookies(page);

    await expect(
        page.getByRole("heading", {
            name: "Fiat E2E Alfa",
        }),
    ).toBeVisible();

    await page.getByRole("button", {
        name: "Filtros",
        exact: true,
    }).click();

    await page
        .getByRole("searchbox", { name: "Busca" })
        .fill("beta");

    await page.getByRole("button", {
        name: "Fechar filtros",
    }).click();

    await expect(
        page
            .getByRole("main")
            .getByRole("heading", { level: 3 }),
    ).toHaveText(["Honda E2E Beta"]);
});

test("contato e preferências de cookies não enviam dados externos", async ({
    page,
}) => {
    await page.goto("/sobre");

    await rejeitarCookies(page);

    await expect(
        page
            .locator(
                'a[href="https://www.instagram.com/moveomotors"]',
            )
            .first(),
    ).toBeVisible();

    await expect(
        page
            .locator(
                'a[href="mailto:moveomotors@gmail.com"]',
            )
            .first(),
    ).toBeVisible();
});