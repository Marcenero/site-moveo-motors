import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import EstoquePage from "../../src/app/estoque/page";
import veiculos from "../fixtures/veiculos.json";

vi.mock("../../src/components/layout/Header", () => ({
    default: () => null,
}));

vi.mock("../../src/components/layout/Footer", () => ({
    default: () => null,
}));

const resposta = (lista = veiculos) =>
    Response.json({
        ok: true,
        total: lista.length,
        veiculos: lista,
    });

const nomes = () =>
    within(screen.getByRole("main"))
        .getAllByRole("heading", { level: 3 })
        .map((h) => h.textContent);

describe("Estoque", () => {
    it("carrega o catálogo e permite ordenar por preço, km, ano e recentes", async () => {
        vi.mocked(fetch).mockResolvedValueOnce(resposta());

        render(<EstoquePage />);

        expect(
            screen.getByText(/Catálogo - Carregando/),
        ).toBeInTheDocument();

        await screen.findByRole("heading", {
            name: "Fiat E2E Alfa",
        });

        expect(nomes()).toEqual([
            "Fiat E2E Gama",
            "Honda E2E Beta",
            "Fiat E2E Alfa",
        ]);

        const select = within(
            screen.getByRole("main"),
        ).getByRole("combobox");

        const user = userEvent.setup();

        await user.selectOptions(select, "preco-asc");

        expect(nomes()).toEqual([
            "Fiat E2E Alfa",
            "Fiat E2E Gama",
            "Honda E2E Beta",
        ]);

        await user.selectOptions(select, "preco-desc");

        expect(nomes()).toEqual([
            "Honda E2E Beta",
            "Fiat E2E Gama",
            "Fiat E2E Alfa",
        ]);

        await user.selectOptions(select, "km-asc");

        expect(nomes()).toEqual([
            "Honda E2E Beta",
            "Fiat E2E Gama",
            "Fiat E2E Alfa",
        ]);

        await user.selectOptions(select, "ano-desc");

        expect(nomes()).toEqual([
            "Honda E2E Beta",
            "Fiat E2E Alfa",
            "Fiat E2E Gama",
        ]);
    });

    it("filtra por busca e permite limpar filtros quando não há resultados", async () => {
        vi.mocked(fetch).mockResolvedValueOnce(resposta());

        render(<EstoquePage />);

        await screen.findByRole("heading", {
            name: "Fiat E2E Alfa",
        });

        const user = userEvent.setup();

        const busca = screen.getByRole("searchbox", {
            name: "Busca",
        });

        await user.type(busca, "alfa");

        expect(nomes()).toEqual(["Fiat E2E Alfa"]);

        await user.clear(busca);
        await user.type(busca, "não existe");

        expect(
            screen.getByText(/Nenhum veículo corresponde/),
        ).toBeInTheDocument();

        await user.click(
            within(screen.getByRole("main")).getByRole(
                "button",
                { name: "Limpar filtros" },
            ),
        );

        expect(nomes()).toHaveLength(3);
        expect(busca).toHaveValue("");
    });

    it("não confunde erro HTTP com estoque vazio e permite tentar novamente", async () => {
        vi.mocked(fetch)
            .mockResolvedValueOnce(
                new Response(null, { status: 503 }),
            )
            .mockResolvedValueOnce(resposta());

        render(<EstoquePage />);

        expect(await screen.findByRole("alert"))
            .toHaveTextContent(
                "Estoque temporariamente indisponível",
            );

        await userEvent.setup().click(
            screen.getByRole("button", {
                name: "Tentar novamente",
            }),
        );

        expect(
            await screen.findByRole("heading", {
                name: "Fiat E2E Alfa",
            }),
        ).toBeInTheDocument();

        expect(fetch).toHaveBeenCalledTimes(2);
    });

    it("distingue lista realmente vazia", async () => {
        vi.mocked(fetch).mockResolvedValueOnce(resposta([]));

        render(<EstoquePage />);

        expect(
            await screen.findByText(
                /Catálogo - Em preparação/,
            ),
        ).toBeInTheDocument();

        expect(
            screen.queryByRole("alert"),
        ).not.toBeInTheDocument();
    });
});