import { useState } from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import {
    GaleriaOrdenavel,
    GaleriaRevisao,
    type FotoEdicao,
} from "../../src/components/admin/veiculos/GaleriaOrdenavel";

vi.mock("@dnd-kit/react", () => ({
    DragDropProvider: ({
        children,
    }: {
        children: React.ReactNode;
    }) => children,
}));

vi.mock("@dnd-kit/react/sortable", () => ({
    useSortable: () => ({
        ref: () => {},
        handleRef: () => {},
        isDragging: false,
    }),
    isSortable: () => false,
}));

const fotos: FotoEdicao[] = [
    { chave: "a", url: "/a.png" },
    { chave: "b", url: "/b.png" },
    { chave: "c", url: "/c.png" },
];

function Galeria({
    desabilitado = false,
}: {
    desabilitado?: boolean;
}) {
    const [atuais, setFotos] = useState(fotos);

    return (
        <>
            <GaleriaOrdenavel
                fotos={atuais}
                setFotos={setFotos}
                remover={(chave) =>
                    setFotos((lista) =>
                        lista.filter((f) => f.chave !== chave),
                    )
                }
                desabilitado={desabilitado}
            />

            <section aria-label="Revisão">
                <GaleriaRevisao fotos={atuais} />
            </section>
        </>
    );
}

describe("Galeria administrativa", () => {
    it("reordena, troca a capa e mantém a ordem na revisão; permite remover", async () => {
        render(<Galeria />);

        const user = userEvent.setup();

        expect(
            screen.getByRole("img", { name: "Foto 1" }),
        ).toHaveAttribute("src", "/a.png");

        expect(
            screen.getByRole("button", {
                name: "Mover foto 1 para trás",
            }),
        ).toBeDisabled();

        await user.click(
            screen.getByRole("button", {
                name: "Mover foto 2 para trás",
            }),
        );

        expect(
            screen.getByRole("img", { name: "Foto 1" }),
        ).toHaveAttribute("src", "/b.png");

        expect(
            within(
                screen.getByRole("region", {
                    name: "Revisão",
                }),
            )
                .getAllByRole("img")
                .map((img) => img.getAttribute("src")),
        ).toEqual(["/b.png", "/a.png", "/c.png"]);

        await user.click(
            screen.getAllByRole("button", {
                name: "Remover",
            })[0],
        );

        expect(
            screen.getByRole("img", { name: "Foto 1" }),
        ).toHaveAttribute("src", "/a.png");

        expect(
            screen.getAllByRole("button", {
                name: "Remover",
            }),
        ).toHaveLength(2);
    });

    it("desabilita manipulação durante uma operação", () => {
        render(<Galeria desabilitado />);

        expect(
            screen
                .getAllByRole("button")
                .every(
                    (button) =>
                        (button as HTMLButtonElement).disabled,
                ),
        ).toBe(true);
    });

    it("renderiza estado vazio", () => {
        render(
            <GaleriaOrdenavel
                fotos={[]}
                setFotos={vi.fn()}
                remover={vi.fn()}
            />,
        );

        expect(
            screen.getByText(/não possui fotografias/),
        ).toBeInTheDocument();
    });
});