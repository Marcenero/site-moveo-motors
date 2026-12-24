import { renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { usePreviewsImagens } from "../../src/lib/imagensVeiculo";

it("valida tipo, tamanho e quantidade e revoga URLs de preview", () => {
    const create = vi.fn(() => "blob:foto-sintetica");
    const revoke = vi.fn();

    const OriginalURL = URL;

    class URLComPreview extends OriginalURL {
        static createObjectURL = create;
        static revokeObjectURL = revoke;
    }

    vi.stubGlobal("URL", URLComPreview);

    const { result, unmount } = renderHook(
        () => usePreviewsImagens(),
    );

    const valido = new File(
        ["abc"],
        "valid.png",
        { type: "image/png" },
    );

    const invalido = new File(
        ["abc"],
        "invalid.gif",
        { type: "image/gif" },
    );

    const grande = new File(
        [new Uint8Array(5 * 1024 * 1024 + 1)],
        "big.png",
        { type: "image/png" },
    );

    const vazio = new File(
        [],
        "empty.png",
        { type: "image/png" },
    );

    const resposta = result.current.adicionarPreviews(
        [valido, invalido, grande, vazio, valido],
        19,
    );

    expect(resposta.fotos).toHaveLength(1);

    expect(resposta.aviso).toContain(
        "Algumas imagens foram ignoradas",
    );

    expect(resposta.aviso).toContain(
        "limite é de 20",
    );

    expect(create).toHaveBeenCalledTimes(1);

    unmount();

    expect(revoke).toHaveBeenCalledWith(
        "blob:foto-sintetica",
    );
});