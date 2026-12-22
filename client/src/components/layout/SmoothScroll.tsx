"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";

const PUBLIC_ROUTES = [
    "/estoque",
    "/servicos",
    "/sobre",
    "/privacidade",
    "/termos",
];

export default function SmoothScroll() {
    const pathname = usePathname();

    useEffect(() => {
        const isPublicPage =
            pathname === "/" ||
            PUBLIC_ROUTES.some(
                (route) =>
                    pathname === route ||
                    pathname.startsWith(`${route}/`)
            );

        if (!isPublicPage) return;

        const lenis = new Lenis({
            autoRaf: true,
            lerp: 0.12,
            smoothWheel: true,
            syncTouch: false,
            anchors: true,
            allowNestedScroll: true,
            respectReducedMotion: true,
            stopInertiaOnNavigate: true,
        });

        return () => {
            lenis.destroy();
        };
    }, [pathname]);

    return null;
}