import type { NextConfig } from "next";

import { getDeployEnvironment, isLoopback, normalizeHttpUrl } from "./src/lib/deploy";
import { getPublicApiUrl } from "./src/lib/env.client";
import { getSiteUrl } from "./src/lib/env.server";

const deploy = getDeployEnvironment();
const isProduction = deploy === "production";

// Valida as origens públicas durante a inicialização do Next.js, inclusive no build.
getSiteUrl();

function getOrigin(value: string | undefined, name: string) {
    if (!value?.trim()) return null;

    const origin = normalizeHttpUrl(value, name, true);
    const url = new URL(origin);

    if (deploy !== "development" && (url.protocol !== "https:" || isLoopback(url.hostname))) {
        throw new Error(`${name} deve usar uma origem HTTPS pública.`);
    }

    return origin;
}

const apiOrigin = getPublicApiUrl();
const supabaseOrigin = getOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL, "NEXT_PUBLIC_SUPABASE_URL");
const imageStorageOrigin = getOrigin(
    process.env.NEXT_PUBLIC_IMAGE_STORAGE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL,
    "NEXT_PUBLIC_IMAGE_STORAGE_URL"
);
const storageHostname = imageStorageOrigin ? new URL(imageStorageOrigin).hostname : "";
const otimizarStorageLocal = process.env.NODE_ENV === "development" &&
    process.env.MOVEO_LOCAL_IMAGE_OPTIMIZER === "true" &&
    deploy === "development" && isLoopback(storageHostname);

function storageImagePattern(): NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]> {
    if (!imageStorageOrigin) return [];

    const url = new URL(imageStorageOrigin);
    const local = isLoopback(url.hostname);

    if (url.protocol !== "https:" && !(url.protocol === "http:" && local && deploy === "development")) {
        return [];
    }

    return [{
        protocol: url.protocol === "https:" ? "https" : "http",
        hostname: url.hostname,
        port: url.port,
        pathname: "/storage/v1/object/public/Imagens/**",
    }];
}

const connectSrc = [
    "'self'",
    apiOrigin,
    supabaseOrigin,
    "https://*.google-analytics.com",
    "https://www.googletagmanager.com",
    "https://www.facebook.com",
].filter(Boolean);

const imgSrc = [
    "'self'",
    "data:",
    "blob:",
    supabaseOrigin,
    imageStorageOrigin,
    "https://*.tile.openstreetmap.org",
    "https://www.facebook.com",
].filter(Boolean);

const contentSecurityPolicy = [
    "default-src 'self'",

    [
        "script-src",
        "'self'",
        "'unsafe-inline'",
        "https://www.googletagmanager.com",
        "https://connect.facebook.net",
    ].join(" "),

    "style-src 'self' 'unsafe-inline'",

    `img-src ${imgSrc.join(" ")}`,

    `connect-src ${connectSrc.join(" ")}`,

    "font-src 'self' data:",

    "object-src 'none'",

    "base-uri 'self'",

    "form-action 'self'",

    "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
    {
        key: "X-Content-Type-Options",
        value: "nosniff",
    },
    {
        key: "Referrer-Policy",
        value: "strict-origin-when-cross-origin",
    },
    {
        key: "X-Frame-Options",
        value: "DENY",
    },
    {
        key: "Permissions-Policy",
        value: "camera=(), microphone=(), geolocation=()",
    },
    {
        key: "Content-Security-Policy-Report-Only",
        value: contentSecurityPolicy,
    },
];

if (!isProduction) {
    securityHeaders.push({
        key: "X-Robots-Tag",
        value: "noindex, nofollow, noarchive",
    });
}

const noIndexHeader = {
    key: "X-Robots-Tag", value: "noIndex, nofollow, noarchive"
};

const nextConfig: NextConfig = {
    experimental: {
        agentUpgrade: "security",
    },

    images: {
        ...(otimizarStorageLocal ? { dangerouslyAllowLocalIP: true, maximumRedirects: 0 } : {}),
        remotePatterns: [
            ...storageImagePattern(),
            {
                protocol: "https",
                hostname: "images.unsplash.com",
                pathname: "/photo-1503376780353-7e6692767b70",
            },
        ],
    },

    async headers() {
        return [
            {
                source: "/(.*)",
                headers: securityHeaders,
            },
            { source: "/admin/:path*", headers: [noIndexHeader] },
            { source: "/api/admin/:path*", headers: [noIndexHeader] },
            { source: "/auth/:path*", headers: [noIndexHeader] },
        ];
    },
};

export default nextConfig;