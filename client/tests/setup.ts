import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { createElement, type ImgHTMLAttributes } from "react";
import { afterEach, beforeEach, vi } from "vitest";

vi.mock("next/image", () => ({
    default: (props: ImgHTMLAttributes<HTMLImageElement>) =>
        createElement("img", {
            src: props.src,
            alt: props.alt,
            onLoad: props.onLoad,
            onError: props.onError,
            className: props.className,
            style: props.style,
            "aria-hidden": props["aria-hidden"],
        }),
}));

vi.mock("next/script", () => ({
    default: ({ id, src }: { id?: string; src?: string }) =>
        createElement("span", {
            "data-testid": id ?? "tracking-external",
            "data-src": src,
        }),
}));

beforeEach(() => {
    vi.stubGlobal(
        "fetch",
        vi.fn(async () => {
            throw new Error("Requisição não simulada");
        }),
    );

    vi.stubGlobal(
        "matchMedia",
        vi.fn((query: string) => ({
            matches: false,
            media: query,
            onchange: null,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })),
    );

    vi.stubEnv("NEXT_PUBLIC_DEPLOY_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://localhost:4301");
    vi.stubEnv("NEXT_PUBLIC_GA_MEASUREMENT_ID", "");
    vi.stubEnv("NEXT_PUBLIC_META_PIXEL_ID", "");
});

afterEach(() => {
    cleanup();

    document.cookie =
        "moveo_cookie_consent=; Path=/; Max-Age=0";

    sessionStorage.clear();
    localStorage.clear();

    vi.useRealTimers();
});