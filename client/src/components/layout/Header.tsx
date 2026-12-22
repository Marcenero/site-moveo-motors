
"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";

const TOP_OFFSET = 80;
const SCROLL_THRESHOLD = 12;

export default function Header() {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isHeaderHidden, setIsHeaderHidden] = useState(false);

    useEffect(() => {
        let previousY = Math.max(0, window.scrollY);
        let accumulatedDelta = 0;

        function handleScroll() {
            const currentY = Math.max(0, window.scrollY);
            const delta = currentY - previousY;

            previousY = currentY;

            // Mantém a navbar visível no topo ou com o menu aberto.
            if (currentY <= TOP_OFFSET || isMenuOpen) {
                accumulatedDelta = 0;
                setIsHeaderHidden(false);
                return;
            }

            if (delta === 0) return;

            // Reinicia o deslocamento acumulado ao mudar de direção.
            if (Math.sign(accumulatedDelta) !== Math.sign(delta)) {
                accumulatedDelta = 0;
            }

            accumulatedDelta += delta;

            // Recolhe a navbar ao rolar para baixo.
            if (accumulatedDelta >= SCROLL_THRESHOLD) {
                setIsHeaderHidden(true);
                accumulatedDelta = 0;
            }

            // Exibe a navbar ao rolar para cima.
            else if (accumulatedDelta <= -SCROLL_THRESHOLD) {
                setIsHeaderHidden(false);
                accumulatedDelta = 0;
            }
        }

        window.addEventListener("scroll", handleScroll, {
            passive: true,
        });

        return () => {
            window.removeEventListener("scroll", handleScroll);
        };
    }, [isMenuOpen]);

    const isVisible = !isHeaderHidden || isMenuOpen;

    return (
        <>
            <nav
                className={`
                    fixed inset-x-0 top-0 w-full z-50
                    bg-black/95 backdrop-blur-sm
                    border-b border-[#D9A300]/20
                    transition-transform duration-300 ease-in-out
                    motion-reduce:transition-none
                    has-[:focus-visible]:translate-y-0
                    has-[:focus-visible]:transition-none
                    ${isVisible ? "translate-y-0" : "-translate-y-full"}
                `}
            >
                <div className="max-w-7xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between">
                    {/* Logo */}
                    <div className="flex items-center shrink-0">
                        <Link href="/">
                            <Image
                                src="/Moveo-motors3.png"
                                alt="Moveo Motors Logo"
                                width={200}
                                height={80}
                                className="h-10 sm:h-12 md:h-14 w-auto"
                                loading="eager"
                            />
                        </Link>
                    </div>

                    {/* Links desktop */}
                    <div className="hidden md:flex items-center gap-10 text-white/80 font-semibold text-sm uppercase tracking-widest">
                        <Link
                            href="/estoque"
                            className="hover:text-[#D9A300] transition-colors"
                        >
                            Estoque
                        </Link>

                        <Link
                            href="/servicos"
                            className="hover:text-[#D9A300] transition-colors"
                        >
                            Serviços
                        </Link>

                        <Link
                            href="/sobre"
                            className="hover:text-[#D9A300] transition-colors"
                        >
                            Sobre Nós
                        </Link>
                    </div>

                    {/* Botão do menu mobile */}
                    <button
                        type="button"
                        className="md:hidden shrink-0 text-white hover:text-[#FFFBEA] transition-colors"
                        onClick={() => {
                            setIsHeaderHidden(false);
                            setIsMenuOpen((previous) => !previous);
                        }}
                        aria-label={
                            isMenuOpen ? "Fechar menu" : "Abrir menu"
                        }
                        aria-expanded={isMenuOpen}
                    >
                        {isMenuOpen ? <X size={28} /> : <Menu size={28} />}
                    </button>
                </div>

                {/* Menu mobile */}
                {isMenuOpen && (
                    <div className="md:hidden bg-black border-t border-[#D9A300]/10 p-6 flex flex-col gap-6 animate-in slide-in-from-top fade-in duration-300">
                        <Link
                            href="/estoque"
                            className="text-white text-lg font-bold"
                            onClick={() => setIsMenuOpen(false)}
                        >
                            Estoque
                        </Link>

                        <Link
                            href="/servicos"
                            className="text-white text-lg font-bold"
                            onClick={() => setIsMenuOpen(false)}
                        >
                            Serviços
                        </Link>

                        <Link
                            href="/sobre"
                            className="text-white text-lg font-bold"
                            onClick={() => setIsMenuOpen(false)}
                        >
                            Sobre Nós
                        </Link>
                    </div>
                )}
            </nav>

            {/* Fundo clicável */}
            {isMenuOpen && (
                <button
                    type="button"
                    aria-label="Fechar menu"
                    onClick={() => setIsMenuOpen(false)}
                    className="fixed inset-0 z-40 bg-black/20 md:hidden"
                />
            )}
        </>
    );
}