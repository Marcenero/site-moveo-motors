export const BUCKET_IMAGENS = "Imagens";
export const PREFIXO_IMAGENS = "veiculos/v2/";
const PATH_PUBLICO = `/storage/v1/object/public/${BUCKET_IMAGENS}/`;
const UUID = "[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const CAMINHO_NOVO = new RegExp(`^${PREFIXO_IMAGENS}${UUID}\\.webp$`);
const CAMINHO_LEGADO = new RegExp(`^veiculos/${UUID}\\.webp$`, "i");

export function caminhoGerenciado(caminho: string) {
    return CAMINHO_NOVO.test(caminho);
}

export function classificarImagem(valor: string, base: string) {
    try {
        if (valor !== valor.trim() || /[\r\n\t]/.test(valor)) return { tipo: "incerta" } as const;
        const origem = new URL(base);
        const url = new URL(valor);
        if (!["http:", "https:"].includes(url.protocol) || url.username || url.password) {
            return { tipo: "incerta" } as const;
        }
        if (url.origin !== origem.origin && !url.pathname.includes("/storage/v1/object/")) {
            return { tipo: "externa" } as const;
        }
        if (url.origin === origem.origin && url.pathname.startsWith(PATH_PUBLICO)) {
            const caminho = url.pathname.slice(PATH_PUBLICO.length);
            // Usar a representação original impede aceitar segmentos normalizados e aliases codificados.
            if (!valor.endsWith(PATH_PUBLICO + caminho) || /[?#\\]/.test(valor)) {
                return { tipo: "incerta" } as const;
            }
            if (caminhoGerenciado(caminho)) return { tipo: "gerenciada", caminho } as const;
            if (CAMINHO_LEGADO.test(caminho)) return { tipo: "legada", caminho } as const;
        }
    } catch {
        return { tipo: "incerta" } as const;
    }
    return { tipo: "incerta" } as const;
}

export function caminhoLegado(caminho: string) {
    return CAMINHO_LEGADO.test(caminho);
}

export function confirmarRemocoes(data: unknown, caminhos: readonly string[]) {
    const esperados = new Set(caminhos);
    const confirmados = new Set<string>();
    return Array.isArray(data) && data.length === esperados.size && data.every((objeto) => {
        if (
            !objeto || typeof objeto !== "object" ||
            ("bucket_id" in objeto && objeto.bucket_id !== BUCKET_IMAGENS) ||
            typeof objeto.name !== "string" || !esperados.has(objeto.name) ||
            confirmados.has(objeto.name)
        ) return false;
        confirmados.add(objeto.name);
        return true;
    });
}
