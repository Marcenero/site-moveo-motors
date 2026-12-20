import { getPublicUrl, normalizeHttpUrl } from "./deploy";
import { getPublicApiUrl } from "./env.client";

export function getApiUrl() {
    const apiUrl = process.env.API_URL?.trim();

    return apiUrl ? normalizeHttpUrl(apiUrl, "API_URL") : getPublicApiUrl();
}

export function getSiteUrl() {
    return getPublicUrl(process.env.NEXT_PUBLIC_SITE_URL, "NEXT_PUBLIC_SITE_URL", "http://localhost:3000");
}