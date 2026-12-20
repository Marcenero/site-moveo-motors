export type DeployEnvironment = "development" | "staging" | "production";

export function getDeployEnvironment(
    value = process.env.NEXT_PUBLIC_DEPLOY_ENV,
    nodeEnv = process.env.NODE_ENV
): DeployEnvironment {
    const mode = value?.trim();
    if (mode === "development" || mode === "staging" || mode === "production") return mode;
    if (!mode && nodeEnv !== "production") return "development";

    throw new Error("NEXT_PUBLIC_DEPLOY_ENV deve ser development, staging ou production.");
}

export function isPublicDeploy() {
    return getDeployEnvironment() === "production";
}

export function isLoopback(hostname: string) {
    return ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
}

export function normalizeHttpUrl(value: string, name: string, originOnly = false) {
    try {
        const url = new URL(value.trim());

        if (
            !["http:", "https:"].includes(url.protocol) ||
            url.username || url.password || url.hostname.includes("*") ||
            url.search || url.hash ||
            (originOnly && url.pathname !== "/")
        ) throw new Error();

        return originOnly ? url.origin : url.href.replace(/\/+$/, "");
    } 
    catch {
        throw new Error(`${name} deve conter uma URL HTTP ou HTTPS válida, sem credenciais, query ou fragmento.`);
    }
}

export function getPublicUrl(value: string | undefined, name: string, developmentDefault: string) {
    const mode = getDeployEnvironment();
    const configured = value?.trim();

    if (!configured && mode !== "development") {
        throw new Error(`${name} deve ser configurada em homologação e produção.`);
    }

    const result = normalizeHttpUrl(configured || developmentDefault, name, true);
    const url = new URL(result);

    if (mode !== "development" && (url.protocol !== "https:" || isLoopback(url.hostname))) {
        throw new Error(`${name} deve usar HTTPS e uma origem pública em homologação e produção.`);
    }

    return result;
}