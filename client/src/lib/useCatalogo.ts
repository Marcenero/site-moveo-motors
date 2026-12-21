// Landing page e página de estoque compartilham a lógica de carregamento
"use client";

import { useCallback, useEffect, useState } from "react";
import type { VeiculoCatalogo } from "../types/veiculo";
import {
    buscarCatalogo,
    criarCarregadorCatalogo,
    FalhaCatalogo,
    type EstadoCatalogo,
} from "./catalogo";
import { getPublicApiUrl } from "./env.client";
import { logError } from "./logger";

const SEM_VEICULOS: VeiculoCatalogo[] = [];

export function useCatalogo(local: "inventory" | "home") {
    const [estado, setEstado] = useState<EstadoCatalogo>({
        status: "carregando",
    });

    const [carregador] = useState(() =>
        criarCarregadorCatalogo(
            async signal => buscarCatalogo(getPublicApiUrl(), signal)
        )
    );

    const carregar = useCallback(() => {
        void carregador.carregar(setEstado, error => {
            logError(
                local === "inventory"
                    ? "inventory_fetch_failed"
                    : "featured_vehicles_fetch_failed",
                error,
                {
                    component: local,
                    operation: local === "inventory"
                        ? "buscar_veiculos"
                        : "buscar_veiculos_destaque",
                    ...(error instanceof FalhaCatalogo
                        ? { code: error.codigo, status: error.status }
                        : {}),
                }
            );
        });
    }, [carregador, local]);

    useEffect(() => {
        carregar();

        return carregador.cancelar;
    }, [carregar, carregador]);

    const tentarNovamente = () => {
        setEstado({ status: "carregando" });
        carregar();
    };

    return {
        estado,
        veiculos: estado.status === "sucesso"
            ? estado.veiculos
            : SEM_VEICULOS,
        tentarNovamente,
    };
}