import { useEffect, useRef } from "react";
import { adminFetch } from "./adminFetch";

export const LIMITE_IMAGENS = 20;
export const LIMITE_IMAGEM_MB = 5;
const LIMITE_IMAGEM_BYTES = LIMITE_IMAGEM_MB * 1024 * 1024;
const TIPOS_PERMITIDOS = new Set(["image/jpeg", "image/png", "image/webp"]);
export const FORMATOS_IMAGEM_ACEITOS = [...TIPOS_PERMITIDOS].join(",");

export function usePreviewsImagens() {
    const previewUrls = useRef(new Set<string>());

    useEffect(() => {
        const urls = previewUrls.current;
        return () => {
            urls.forEach((url) => URL.revokeObjectURL(url));
            urls.clear();
        };
    }, []);

    function adicionarPreviews(arquivos: File[], quantidadeAtual = previewUrls.current.size) {
        const validos = arquivos.filter(
            ({ type, size }) =>
                TIPOS_PERMITIDOS.has(type) && size > 0 && size <= LIMITE_IMAGEM_BYTES
        );
        const vagas = Math.max(0, LIMITE_IMAGENS - quantidadeAtual);
        const avisos: string[] = [];
        if (validos.length !== arquivos.length) {
            avisos.push(
                `Algumas imagens foram ignoradas. Utilize JPEG, PNG ou WebP, com até ${LIMITE_IMAGEM_MB} MB por arquivo.`
            );
        }
        if (validos.length > vagas) {
            avisos.push(
                `As imagens excedentes foram ignoradas. O limite é de ${LIMITE_IMAGENS} fotografias.`
            );
        }

        const fotos = validos.slice(0, vagas).map((arquivo) => {
            const chave = crypto.randomUUID();
            const url = URL.createObjectURL(arquivo);
            previewUrls.current.add(url);
            return { chave, arquivo, url };
        });
        return { fotos, aviso: avisos.join(" ") };
    }

    function revogarPreview(url: string) {
        if (previewUrls.current.delete(url)) URL.revokeObjectURL(url);
    }

    return { adicionarPreviews, revogarPreview };
}

function urlImagemValida(valor: unknown): valor is string {
    if (typeof valor !== "string" || valor.length > 2048) return false;

    try {
        const { protocol } = new URL(valor);
        return protocol === "https:" || protocol === "http:";
    } catch {
        return false;
    }
}

export async function uploadImagensNoBackend(arquivos: File[]): Promise<string[]> {
    if (arquivos.length === 0) return [];

    const formData = new FormData();
    arquivos.forEach((arquivo) => formData.append("imagens", arquivo));

    const resposta = await adminFetch("/veiculos/upload-imagens", {
        method: "POST",
        body: formData,
    });

    if (!resposta.ok) {
        if (resposta.status === 401) throw new Error("Sua sessão expirou. Faça login novamente.");
        if (resposta.status === 429) {
            throw new Error(
                "Muitos uploads foram realizados. Aguarde alguns minutos e tente novamente."
            );
        }
        const dadosErro = await resposta.json().catch(() => null);
        const mensagem = dadosErro?.erro || dadosErro?.error;
        if (typeof mensagem === "string") throw new Error(mensagem);
        if (resposta.status === 403)
            throw new Error("Você não possui permissão para enviar imagens.");
        if (resposta.status === 413)
            throw new Error("O envio excede o limite de tamanho por requisição do servidor.");
        throw new Error("Erro ao enviar imagens.");
    }

    const dados: unknown = await resposta.json().catch(() => null);
    if (
        typeof dados !== "object" ||
        dados === null ||
        !("urls" in dados) ||
        !Array.isArray(dados.urls) ||
        !dados.urls.every(urlImagemValida)
    ) {
        throw new Error("O servidor retornou uma lista de imagens inválida.");
    }
    if (dados.urls.length !== arquivos.length) {
        throw new Error("O servidor retornou uma quantidade de imagens diferente da enviada.");
    }

    return dados.urls;
}
