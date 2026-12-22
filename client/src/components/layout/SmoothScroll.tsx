
"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import { OverlayScrollbars } from "overlayscrollbars";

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

        // Preserva a scrollbar nativa em dispositivos móveis
        // e em ambientes de alto contraste.
        const canUseOverlay = window.matchMedia(
            "(hover: hover) and (pointer: fine) and (forced-colors: none)"
        ).matches;

        const overlay = canUseOverlay
            ? OverlayScrollbars(
                  {
                      target: document.body,
                      cancel: {
                          body: null,
                      },
                  },
                  {
                      scrollbars: {
                          theme: "os-theme-moveo",
                          autoHide: "never",
                          dragScroll: true,
                      },
                  }
              )
            : null;

        // Preserva a rolagem do documento utilizada pelo Lenis
        // e pela navbar retrátil.
        if (
            overlay &&
            OverlayScrollbars.valid(overlay) &&
            overlay.elements().scrollOffsetElement !==
                document.scrollingElement
        ) {
            overlay.destroy();
        }

        const lenis = new Lenis({
            autoRaf: true,
            lerp: 0.10,
            smoothWheel: true,
            syncTouch: false,
            anchors: {
                lerp: 0.04,
            },
            allowNestedScroll: true,
            respectReducedMotion: true,
            stopInertiaOnNavigate: true,
        });

        return () => {
            lenis.destroy();

            if (overlay && OverlayScrollbars.valid(overlay)) {
                overlay.destroy();
            }
        };
    }, [pathname]);

    return null;
}