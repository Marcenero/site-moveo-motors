import type { Metadata } from "next";
import Link from "next/link";
import {
    ArrowDown,
    ArrowRight,
    Check,
    ShieldCheck,
    Handshake,
    SearchCheck,
} from "lucide-react";

import Header from "../../components/layout/Header";
import Footer from "../../components/layout/Footer";
import CanaisAtendimento from "./CanaisAtendimento";

export const metadata: Metadata = {
    title: "Sobre Nós — versão alternativa",

    description:
        "Conheça a Moveo Motors e nossos canais de atendimento.",

    robots: {
        index: false,
        follow: false,
        googleBot: {
            index: false,
            follow: false,
        },
    },
};

const valores = [
    {
        titulo: "Confiança",
        descricao:
            "Acreditamos que a escolha de um veículo deve ser feita com tranquilidade e confiança.",
        Icone: SearchCheck,
    },
    {
        titulo: "Qualidade",
        descricao:
            "Selecionamos nossos seminovos com atenção à qualidade e à segurança.",
        Icone: ShieldCheck,
    },
    {
        titulo: "Transparência",
        descricao:
            "Valorizamos uma negociação clara e um atendimento próximo, do início à escolha.",
        Icone: Handshake,
    },
];

const primaryAction =
    "inline-flex min-h-13 items-center justify-center gap-3 rounded-lg bg-[#D9A300] px-6 py-3.5 text-sm font-bold text-[#171717] transition-colors hover:bg-[#efba22] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D9A300] motion-reduce:transition-none";

export default function SobrePage() {
    return (
        <div className="min-h-screen bg-[#f7f7f7] pt-20 font-sans text-[#171717] selection:bg-[#D9A300] selection:text-black">
            <Header />

            <main>
                {/* Apresentação */}
                <section className="relative isolate overflow-hidden bg-[#101010] text-white">
                    {/* Placeholder temporário para a fotografia da loja */}
                    <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-[#292929]"
                    />

                    {/* Degradê sobre o fundo */}
                    <div
                        aria-hidden="true"
                        className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/80 to-black/25 max-md:bg-black/65"
                    />

                    <div className="relative mx-auto flex min-h-[560px] max-w-7xl flex-col justify-center px-6 py-20 sm:px-10 lg:min-h-[620px] lg:px-16">
                        <h1 className="max-w-2xl text-balance text-4xl font-bold leading-[1.08] tracking-[-0.035em] sm:text-5xl lg:text-7xl">
                            Seu próximo carro começa com{" "}
                            <span className="text-[#D9A300]">
                                confiança.
                            </span>
                        </h1>

                        <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/85">
                            Conheça a Moveo Motors e nosso compromisso
                            com uma compra simples, segura e transparente.
                        </p>

                        <div className="mt-9 flex flex-wrap gap-4">
                            <Link
                                href="#contato"
                                scroll={false}
                                className={primaryAction}
                            >
                                Fale conosco

                                <ArrowDown
                                    size={17}
                                    aria-hidden="true"
                                />
                            </Link>
                        </div>
                    </div>
                </section>

                {/* Sobre a empresa e missão */}
                <section
                    aria-labelledby="sobre-titulo"
                    className="mx-auto max-w-7xl px-6 py-20 sm:px-10 lg:px-16 lg:py-28"
                >
                    <div className="grid gap-12 lg:grid-cols-[1.15fr_0.85fr] lg:gap-20">
                        <div>
                            <h2
                                id="sobre-titulo"
                                className="max-w-2xl text-balance text-3xl font-bold leading-tight tracking-[-0.03em] sm:text-5xl"
                            >
                                Mais do que vender carros,
                                construímos relações.
                            </h2>

                            <div
                                className="mt-6 h-1 w-16 bg-[#D9A300]"
                                aria-hidden="true"
                            />

                            <p className="mt-7 max-w-prose text-lg leading-relaxed text-[#555]">
                                Na Moveo Motors, acreditamos que a compra
                                de um veículo é um marco na vida de nossos
                                clientes. Por isso, cada veículo do nosso
                                estoque é selecionado criteriosamente,
                                priorizando qualidade, procedência e
                                segurança em cada negociação.
                            </p>
                        </div>

                        <div className="rounded-2xl bg-[#eeeae1] p-7 sm:p-10">
                            <h3 className="text-sm font-bold text-[#755700]">
                                Nossa missão
                            </h3>

                            <p className="mt-4 text-2xl font-semibold leading-snug tracking-tight">
                                Tornar a compra do seu próximo veículo
                                uma experiência simples, segura e
                                transparente.
                            </p>

                            <p className="mt-5 leading-relaxed text-[#555]">
                                Nosso atendimento é próximo e humano,
                                buscando entender suas necessidades
                                para ajudar você a escolher com
                                confiança e tranquilidade.
                            </p>
                        </div>
                    </div>
                </section>

                {/* Valores da empresa */}
                <section
                    aria-labelledby="valores-titulo"
                    className="bg-[#151515] text-white"
                >
                    <div className="mx-auto grid max-w-7xl gap-12 px-6 py-20 sm:px-10 lg:grid-cols-[1fr_1.15fr] lg:gap-24 lg:px-16 lg:py-24">
                        <div>
                            <h2
                                id="valores-titulo"
                                className="text-balance text-3xl font-bold leading-tight tracking-[-0.03em] sm:text-5xl"
                            >
                                O que guia nossas escolhas.
                            </h2>

                            <p className="mt-5 max-w-md text-lg leading-relaxed text-white/75">
                                O nosso compromisso começa na seleção
                                dos veículos e continua no atendimento.
                            </p>
                        </div>

                        <ul className="divide-y divide-white/15 border-y border-white/15">
                            {valores.map(
                                ({ titulo, descricao, Icone }) => (
                                    <li
                                        key={titulo}
                                        className="flex gap-5 py-6"
                                    >
                                        <Icone
                                            size={29}
                                            className="mt-1 shrink-0 text-[#D9A300]"
                                            aria-hidden="true"
                                        />

                                        <div>
                                            <h3 className="text-xl font-semibold">
                                                {titulo}
                                            </h3>

                                            <p className="mt-2 leading-relaxed text-white/75">
                                                {descricao}
                                            </p>
                                        </div>
                                    </li>
                                )
                            )}
                        </ul>
                    </div>
                </section>

                {/* Redirecionamento para o estoque */}
                <section
                    aria-labelledby="estoque-titulo"
                    className="border-b border-[#dedbd3] bg-[#ece9e1]"
                >
                    <div className="mx-auto flex max-w-7xl flex-col items-start gap-8 px-6 py-14 sm:px-10 md:flex-row md:items-center md:justify-between lg:px-16">
                        <div>
                            <h2
                                id="estoque-titulo"
                                className="text-balance text-3xl font-bold tracking-[-0.03em] sm:text-4xl"
                            >
                                Encontre o carro certo para você.
                            </h2>

                            <p className="mt-3 flex items-center gap-2 text-[#555]">
                                <Check
                                    size={19}
                                    className="shrink-0 text-[#755700]"
                                    aria-hidden="true"
                                />

                                Explore os veículos disponíveis
                                em nosso estoque.
                            </p>
                        </div>

                        <Link
                            href="/estoque"
                            className={primaryAction + " shrink-0"}
                        >
                            Conhecer o estoque

                            <ArrowRight
                                size={18}
                                aria-hidden="true"
                            />
                        </Link>
                    </div>
                </section>

                {/* Canais de atendimento */}
                <CanaisAtendimento />
            </main>

            <Footer />
        </div>
    );
}