import { describe, expect, it } from "vitest";

import {
    extrairMarca,
    filtrar,
    FILTROS_INICIAIS,
    type FilterState,
} from "../../src/components/estoque/listagem/Filters";

import veiculos from "../fixtures/veiculos.json";

describe("Filtros do estoque", () => {
    it("extrai a marca e preserva o estoque original", () => {
        expect(extrairMarca("  Fiat   Uno")).toBe("Fiat");

        expect(filtrar(veiculos, FILTROS_INICIAIS))
            .toEqual(veiculos);

        expect(veiculos.map((v) => v.id))
            .toEqual([101, 102, 103]);
    });

    it.each([
        [{ busca: "ALFA" }, [101]],
        [{ marca: "Fiat" }, [101, 103]],
        [{ precoMax: 65000 }, [101, 103]],
        [{ anoMin: 2020, anoMax: 2023 }, [101, 102]],
        [{ kmMax: 40000 }, [102, 103]],
        [{ cambio: ["Automático"] }, [102, 103]],
        [{ combustivel: ["Gasolina"] }, [102]],
        [{ ipvaPago: true }, [101, 103]],
        [
            {
                marca: "Fiat",
                cambio: ["Automático"],
                ipvaPago: true,
            },
            [103],
        ],
        [{ busca: "inexistente" }, []],
    ] satisfies [Partial<FilterState>, number[]][])(
        "aplica %j",
        (filtro, ids) => {
            const resultado = filtrar(veiculos, {
                ...FILTROS_INICIAIS,
                ...filtro,
            });

            expect(resultado.map((v) => v.id)).toEqual(ids);
        },
    );
});