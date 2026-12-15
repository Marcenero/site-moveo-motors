import type { NextConfig } from "next";

const isProduction = process.env.VERCEL_ENV === "production";

function getOrigin(value: string | undefined) {
    if (!value) {
        return null;
    }

    try {
        const url = new URL(value);
        return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password &&
            !url.hostname.includes("*") ? url.origin : null;
    } catch {
        return null;
    }
}

const apiOrigin = getOrigin(process.env.NEXT_PUBLIC_API_URL);
const supabaseOrigin = getOrigin(process.env.NEXT_PUBLIC_SUPABASE_URL);
const imageStorageOrigin = getOrigin(
    process.env.NEXT_PUBLIC_IMAGE_STORAGE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL
);
const storageHostname = imageStorageOrigin ? new URL(imageStorageOrigin).hostname : "";
const otimizarStorageLocal = process.env.NODE_ENV === "development" &&
    process.env.MOVEO_LOCAL_IMAGE_OPTIMIZER === "true" &&
    ["localhost", "127.0.0.1", "[::1]"].includes(storageHostname);

function storageImagePattern(): NonNullable<NonNullable<NextConfig["images"]>["remotePatterns"]> {
    if (!imageStorageOrigin) return [];
    const url = new URL(imageStorageOrigin);
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    if (url.protocol !== "https:" && !(url.protocol === "http:" && local && !isProduction)) {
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

const nextConfig: NextConfig = {
    experimental: {
        agentUpgrade: "security",
    },

    images: {
        ...(otimizarStorageLocal ? { dangerouslyAllowLocalIP: true, maximumRedirects: 0 } : {}),
        remotePatterns: otimizarStorageLocal ? storageImagePattern() : [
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
        ];
    },
};

export default nextConfig;
