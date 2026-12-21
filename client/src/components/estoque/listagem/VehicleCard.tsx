"use client";

import { useEffect, useReducer, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ChevronsRight } from "lucide-react";
import type { VeiculoCatalogo } from "../../../types/veiculo";

type VehicleCardProps = {
    veiculo: VeiculoCatalogo;
};

const INTERVALO_FOTOS = 2500;
const DURACAO_TRANSICAO = 400;
const TEMPO_MAXIMO_CARGA = 15000;
const PREFERENCIA_CARROSSEL = "(any-hover: hover) and (prefers-reduced-motion: no-preference)";
const PLACEHOLDER = "/Moveo-motors3.jpeg";
const INDICE_PLACEHOLDER = -1;

type ProximaFoto = {
    indice: number;
    fase: "carregando" | "pronta" | "entrando" | "recuando";
};

type EstadoFotos = {
    atual: number;
    proxima: ProximaFoto | null;
    falhas: ReadonlySet<number>;
    ativo: boolean;
};

type AcaoFotos =
    | { tipo: "hover"; ativo: boolean }
    | { tipo: "solicitar"; indice: number; estado: EstadoFotos }
    | { tipo: "pronta" | "animar" | "concluir"; foto: ProximaFoto }
    | { tipo: "falha"; indice: number; foto: ProximaFoto | null };

function atualizarFotos(estado: EstadoFotos, acao: AcaoFotos): EstadoFotos {
    const { atual, proxima } = estado;

    switch (acao.tipo) {
        case "hover": {
            const capa = estado.falhas.has(0) ? INDICE_PLACEHOLDER : 0;
            if (acao.ativo || !proxima || proxima.indice === capa) {
                return { ...estado, ativo: acao.ativo };
            }
            const desfazer = proxima.fase === "entrando" || proxima.fase === "recuando";
            return { ...estado, ativo: false, proxima: desfazer ? { ...proxima, fase: "recuando" } : null };
        }
        case "solicitar":
            if (acao.estado !== estado) return estado;
            return { ...estado, proxima: { indice: acao.indice, fase: "carregando" } };
        case "pronta":
        case "animar":
            if (!proxima || proxima !== acao.foto) return estado;
            return {
                ...estado,
                proxima: { ...proxima, fase: acao.tipo === "pronta" ? "pronta" : "entrando" },
            };
        case "concluir":
            if (!proxima || proxima !== acao.foto) return estado;
            return { ...estado, atual: proxima.fase === "entrando" ? proxima.indice : atual, proxima: null };
        case "falha":
            if (acao.foto ? proxima !== acao.foto : atual !== acao.indice) return estado;
            if (estado.falhas.has(acao.indice)) return estado;
            return {
                ...estado,
                atual: acao.foto ? atual : INDICE_PLACEHOLDER,
                proxima: acao.foto || proxima?.indice === INDICE_PLACEHOLDER ? null : proxima,
                falhas: new Set([...estado.falhas, acao.indice]),
            };
    }
}

function FotosVeiculo({ imagens, alt, ativo }: { imagens: string[]; alt: string; ativo: boolean }) {
    const total = imagens.length;
    const [estado, dispatch] = useReducer(atualizarFotos, {
        atual: total > 0 ? 0 : INDICE_PLACEHOLDER, proxima: null, falhas: new Set<number>(), ativo,
    });

    if (estado.ativo !== ativo) dispatch({ tipo: "hover", ativo });

    const { atual, proxima } = estado;

    useEffect(() => {
        const { atual, proxima, falhas, ativo } = estado;
        if (proxima?.fase === "carregando") {
            const limite = setTimeout(
                () => dispatch({ tipo: "falha", indice: proxima.indice, foto: proxima }),
                TEMPO_MAXIMO_CARGA
            );
            return () => clearTimeout(limite);
        }
        if (proxima?.fase === "pronta") {
            // Deixa o navegador pintar a camada transparente antes de mudar sua opacidade.
            let quadroAnimacao = 0;
            const quadroInicial = requestAnimationFrame(() => {
                quadroAnimacao = requestAnimationFrame(() => dispatch({ tipo: "animar", foto: proxima }));
            });
            return () => {
                cancelAnimationFrame(quadroInicial);
                cancelAnimationFrame(quadroAnimacao);
            };
        }

        if (proxima) {
            const fim = setTimeout(() => dispatch({ tipo: "concluir", foto: proxima }), DURACAO_TRANSICAO);
            return () => clearTimeout(fim);
        }

        const capa = total === 0 || falhas.has(0) ? INDICE_PLACEHOLDER : 0;
        const indice = ativo && total > 1
            ? Array.from({ length: total - (atual >= 0 ? 1 : 0) }, (_, passo) => (atual + 1 + passo) % total)
                  .find((posicao) => !falhas.has(posicao))
            : atual !== capa && !falhas.has(capa) ? capa : undefined;

        if (indice === undefined) return;

        const espera = setTimeout(
            () => dispatch({ tipo: "solicitar", indice, estado }),
            ativo ? INTERVALO_FOTOS : 0
        );
        return () => clearTimeout(espera);
    }, [estado, total]);

    return (
        <div className="relative w-full aspect-[16/10] overflow-hidden bg-gray-100">
            {(proxima ? [atual, proxima.indice] : [atual]).map((indice) => {
                const sobreposta = indice !== atual;
                return (
                    <Image
                        key={indice}
                        src={imagens[indice] ?? PLACEHOLDER}
                        alt={sobreposta ? "" : alt}
                        aria-hidden={sobreposta || undefined}
                        fill
                        loading={sobreposta ? "eager" : undefined}
                        sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
                        onLoad={sobreposta && proxima?.fase === "carregando"
                            ? () => dispatch({ tipo: "pronta", foto: proxima })
                            : undefined}
                        onError={() => dispatch({ tipo: "falha", indice, foto: sobreposta ? proxima : null })}
                        className={sobreposta
                            ? `object-cover z-[1] transition-opacity ease-in-out motion-reduce:transition-none ${proxima?.fase === "entrando" ? "opacity-100" : "opacity-0"}`
                            : "object-cover"}
                        style={sobreposta ? { transitionDuration: `${DURACAO_TRANSICAO}ms` } : undefined}
                    />
                );
            })}

            {total > 1 && (
                <div aria-hidden="true" className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-2 z-10">
                    {imagens.map((_, index) => (
                        <span
                            key={index}
                            className={`h-2 rounded-full transition-all duration-500 motion-reduce:transition-none ${index === atual ? "w-6 bg-[#D9A300]" : "w-2 bg-white/80"}`}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

function gerarSlug(texto: string) {
    return texto
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)+/g, "");
}

export default function VehicleCard({ veiculo }: VehicleCardProps) {
    const urlDetalhes = `/estoque/${gerarSlug(`${veiculo.nome}-${veiculo.ano}`)}-${veiculo.id}`;

    const imagens = veiculo.imagens?.map((imagem) => imagem.url) ?? [];
    const [mouseEmCima, setMouseEmCima] = useState(false);

    useEffect(() => {
        if (imagens.length <= 1) return;
        const consulta = window.matchMedia(PREFERENCIA_CARROSSEL);
        const desativar = () => setMouseEmCima(false);
        consulta.addEventListener("change", desativar);
        return () => consulta.removeEventListener("change", desativar);
    }, [imagens.length]);

    return (
        <Link
            href={urlDetalhes}
            className="group block bg-white rounded-2xl shadow-lg overflow-hidden hover:scale-[1.02] transition-all duration-300"
            onPointerEnter={(evento) => {
                const ponteiroEmHover = evento.pointerType === "mouse" ||
                    (evento.pointerType === "pen" && evento.buttons === 0);
                if (imagens.length > 1 && ponteiroEmHover && window.matchMedia(PREFERENCIA_CARROSSEL).matches) {
                    setMouseEmCima(true);
                }
            }}
            onPointerLeave={() => setMouseEmCima(false)}
        >
            <FotosVeiculo
                key={JSON.stringify([veiculo.id, imagens])}
                imagens={imagens}
                alt={`${veiculo.nome} ${veiculo.ano} à venda na Moveo Motors`}
                ativo={mouseEmCima && imagens.length > 1}
            />

            <div className="p-5 space-y-3">
                <h3 className="text-xl font-semibold text-black">{veiculo.nome}</h3>

                <p className="text-2xl font-bold text-[#D9A300]">
                    R$ {veiculo.preco.toLocaleString("pt-BR")}
                </p>

                <div className="flex flex-wrap gap-3 text-sm text-gray-700">
                    <span>
                        <strong>{veiculo.ano}</strong>
                    </span>

                    <span>&#8226;</span>

                    <span>
                        <strong>{veiculo.km.toLocaleString("pt-BR")} km</strong>
                    </span>

                    <span>&#8226;</span>

                    <span>
                        <strong>{veiculo.cambio}</strong>
                    </span>
                </div>

                <div className="flex items-center gap-3 pt-2">
                    <div className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-[#d9a300] py-3 font-semibold transition-all duration-300 bg-[#c89200] text-black active:scal-[0.98] active:bg-[#c89200] md:bg-white md:text-[#d9a300] md:hover:border-[#c89200] md:hover:bg-[#c89200] md:hover:text-black">
                        Mais detalhes
                        <ChevronsRight size={20} />
                    </div>
                </div>
            </div>
        </Link>
    );
}
