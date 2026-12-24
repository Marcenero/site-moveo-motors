import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import VehicleCard from "../../src/components/estoque/listagem/VehicleCard";
import veiculos from "../fixtures/veiculos.json";

describe("Carrossel no card", () => {
    it("mantém a capa até o hover e a próxima foto carregar", async () => {
        vi.useFakeTimers();
        vi.mocked(matchMedia).mockImplementation(query => ({
            matches: true, media: query, onchange: null, addEventListener: vi.fn(),
            removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        }));
        const { container } = render(<VehicleCard veiculo={veiculos[0]} />);
        const capa = screen.getByRole("img");
        expect(capa).toHaveAttribute("src", "/fixture-alfa-1.png");
        await act(async () => vi.advanceTimersByTimeAsync(3000));
        expect(container.querySelectorAll("img")).toHaveLength(1);
        fireEvent.pointerEnter(screen.getByRole("link"), { pointerType: "mouse", buttons: 0 });
        await act(async () => vi.advanceTimersByTimeAsync(2500));
        const proxima = container.querySelector('img[src="/fixture-alfa-2.png"]');
        expect(proxima).not.toBeNull();
        expect(proxima).toHaveAttribute("aria-hidden", "true");
        fireEvent.load(proxima!);
        await act(async () => vi.advanceTimersByTimeAsync(50));
        await act(async () => vi.advanceTimersByTimeAsync(400));
        expect(screen.getByRole("img")).toHaveAttribute("src", "/fixture-alfa-2.png");
    });

    it("respeita preferência por movimento reduzido e usa placeholder sem fotos", async () => {
        vi.useFakeTimers();
        const { container, rerender } = render(<VehicleCard veiculo={veiculos[0]} />);
        fireEvent.pointerEnter(screen.getByRole("link"), { pointerType: "mouse" });
        await act(async () => vi.advanceTimersByTimeAsync(5000));
        expect(container.querySelectorAll("img")).toHaveLength(1);
        expect(screen.getByRole("img")).toHaveAttribute("src", "/fixture-alfa-1.png");
        rerender(<VehicleCard veiculo={veiculos[1]} />);
        expect(screen.getByRole("img")).toHaveAttribute("src", "/Moveo-motors3.jpeg");
    });
});