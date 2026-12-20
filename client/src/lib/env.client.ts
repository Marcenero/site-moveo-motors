import { getPublicUrl } from "./deploy";

// Validação feita em client\src\lib\deploy.ts
export function getPublicApiUrl() {
    return getPublicUrl(process.env.NEXT_PUBLIC_API_URL, "NEXT_PUBLIC_API_URL", "http://localhost:3001");
}