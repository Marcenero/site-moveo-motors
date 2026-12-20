export function getCorsOrigins(value: string | undefined, nodeEnv = process.env.NODE_ENV): string[] {
    const raw = value?.trim();

    if (!raw) {
        if (nodeEnv === "production") throw new Error("FRONTEND_URL deve ser configurada no backend.");
        
        return ["http://localhost:3000"];
    }

    return [...new Set(raw.split(",").map((entry) => {
        try {
            const url = new URL(entry.trim());
            
            if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
                url.hostname.includes("*") || url.pathname !== "/" || url.search || url.hash ||
                (nodeEnv === "production" && url.protocol !== "https:")) throw new Error();
            
                return url.origin;
        } 
        catch {
            throw new Error("FRONTEND_URL deve conter origens HTTP(S) exatas separadas por vírgulas; use HTTPS em deploy.");
        }
    }))];
}