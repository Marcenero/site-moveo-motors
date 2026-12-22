"use client";

import { useEffect, useState, type ReactNode } from "react";

import {
    ArrowUpRight,
    Clock,
    Mail,
    MapPin,
    Phone,
} from "lucide-react";

import {
    FaFacebookF,
    FaInstagram,
    FaWhatsapp,
} from "react-icons/fa";

import {
    contatoLoja,
    linkTelefone,
    linkWhatsapp,
} from "../../lib/contato";

const LOCATION_HIGHLIGHT_EVENT = "moveo:highlight-location";

type Canal = {
    titulo: string;
    detalhe: string;
    icone: ReactNode;
    href?: string | null;
    externo?: boolean;
    hover?: string;
};

function CanalContato({
    titulo,
    detalhe,
    icone,
    href,
    externo,
    hover,
}: Canal) {
    const conteudo = (
        <>
            <span
                className={`flex size-12 shrink-0 items-center justify-center rounded-xl bg-[#f1e9d4] text-[#755700] transition-colors motion-reduce:transition-none ${
                    href
                        ? hover ??
                          "group-hover:bg-[#D9A300] group-hover:text-black"
                        : ""
                }`}
                aria-hidden="true"
            >
                {icone}
            </span>

            <span className="min-w-0 flex-1">
                <span className="block text-sm text-[#666]">
                    {titulo}
                </span>

                <span className="mt-1 block break-words font-semibold text-[#171717]">
                    {detalhe}
                </span>
            </span>

            {href && (
                <ArrowUpRight
                    size={19}
                    className="shrink-0 text-[#755700]"
                    aria-hidden="true"
                />
            )}
        </>
    );

    const classes =
        "flex min-h-25 items-center gap-4 rounded-xl border border-[#ddd9d0] bg-white p-5";

    // Contatos ainda não configurados não são clicáveis.
    if (!href) {
        return <div className={classes}>{conteudo}</div>;
    }

    return (
        <a
            href={href}
            target={externo ? "_blank" : undefined}
            rel={externo ? "noopener noreferrer" : undefined}
            className={`group ${classes} transition-colors hover:border-[#a67c00] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#946e00] motion-reduce:transition-none`}
        >
            {conteudo}
        </a>
    );
}

function LinkRota({
    href,
    children,
}: {
    href: string | null;
    children: ReactNode;
}) {
    const classes =
        "inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border px-4 py-2 text-sm font-semibold";

    return href ? (
        <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={`${classes} border-[#D9A300] text-[#f4c53e] transition-colors hover:bg-[#D9A300] hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#D9A300] motion-reduce:transition-none`}
        >
            {children}

            <ArrowUpRight
                size={16}
                aria-hidden="true"
            />
        </a>
    ) : (
        <span
            className={`${classes} border-white/20 text-white/60`}
        >
            {children} (em breve)
        </span>
    );
}

export default function CanaisAtendimento() {
    const [destacarLocalizacao, setDestacarLocalizacao] =
        useState(false);

    useEffect(() => {
        let timer: ReturnType<typeof setTimeout>;

        const destacar = () => {
            setDestacarLocalizacao(true);

            clearTimeout(timer);

            timer = setTimeout(() => {
                setDestacarLocalizacao(false);
            }, 2000);
        };

        // Caso o usuário tenha vindo de outra página.
        if (window.location.hash === "#localizacao") {
            destacar();
        }

        // Caso o usuário clique no link do rodapé.
        window.addEventListener(
            LOCATION_HIGHLIGHT_EVENT,
            destacar
        );

        return () => {
            window.removeEventListener(
                LOCATION_HIGHLIGHT_EVENT,
                destacar
            );

            clearTimeout(timer);
        };
    }, []);

    const canais: Canal[] = [
        {
            titulo: "WhatsApp",
            detalhe: contatoLoja.whatsapp
                ? "Iniciar conversa"
                : "Em breve",

            href: linkWhatsapp(contatoLoja.whatsapp),
            externo: true,
            icone: <FaWhatsapp size={25} />,

            hover:
                "group-hover:bg-[#187b43] group-hover:text-white",
        },
        {
            titulo: "Telefone",
            detalhe: contatoLoja.telefone ?? "Em breve",
            href: linkTelefone(contatoLoja.telefone),
            icone: <Phone size={23} />,
        },
        {
            titulo: "E-mail",
            detalhe: contatoLoja.email,
            href: `mailto:${contatoLoja.email}`,
            icone: <Mail size={23} />,
        },
        {
            titulo: "Instagram",
            detalhe: "@moveomotors",
            href: contatoLoja.instagram,
            externo: true,
            icone: <FaInstagram size={23} />,

            hover:
                "group-hover:bg-[#a92b66] group-hover:text-white",
        },
        {
            titulo: "Facebook",
            detalhe: contatoLoja.facebook
                ? "Visitar nossa página"
                : "Em breve",

            href: contatoLoja.facebook,
            externo: true,
            icone: <FaFacebookF size={22} />,

            hover:
                "group-hover:bg-[#1858ad] group-hover:text-white",
        },
        {
            titulo: "Horário de funcionamento",
            detalhe: contatoLoja.horario ?? "Em breve",
            icone: <Clock size={23} />,
        },
    ];

    return (
        <section
            id="contato"
            aria-labelledby="contato-titulo"
            className="mx-auto max-w-7xl scroll-mt-24 px-6 py-20 sm:px-10 lg:px-16 lg:py-24"
        >
            <h2
                id="contato-titulo"
                className="text-balance text-3xl font-bold tracking-[-0.03em] sm:text-5xl"
            >
                Vamos conversar?
            </h2>

            <p className="mt-4 max-w-xl text-lg leading-relaxed text-[#555]">
                Escolha o canal de atendimento que preferir
                para falar com a Moveo Motors.
            </p>

            {/* Cartões dos canais de atendimento */}
            <div className="mt-9 grid gap-4 sm:grid-cols-2">
                {canais.map((canal) => (
                    <CanalContato
                        key={canal.titulo}
                        {...canal}
                    />
                ))}
            </div>

            {/* Localização */}
            <div
                id="localizacao"
                className={`mt-5 flex scroll-mt-28 flex-col gap-6 rounded-2xl bg-[#171717] p-6 text-white transition-shadow motion-reduce:transition-none sm:p-8 lg:flex-row lg:items-center lg:justify-between ${
                    destacarLocalizacao
                        ? "ring-4 ring-[#D9A300]"
                        : ""
                }`}
            >
                <div className="flex gap-4">
                    <MapPin
                        size={29}
                        className="mt-1 shrink-0 text-[#D9A300]"
                        aria-hidden="true"
                    />

                    <div>
                        <h3 className="text-xl font-semibold">
                            Localização
                        </h3>

                        <p className="mt-2 text-white/75">
                            {contatoLoja.endereco ??
                                "Endereço em breve"}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap gap-3">
                    <LinkRota href={contatoLoja.googleMaps}>
                        Google Maps
                    </LinkRota>

                    <LinkRota href={contatoLoja.waze}>
                        Waze
                    </LinkRota>
                </div>
            </div>
        </section>
    );
}