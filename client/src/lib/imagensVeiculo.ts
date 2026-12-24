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

async function mensagemUpload(resposta: Response) {
    if (resposta.status === 401) {
        return "Sua sessão expirou. Entre novamente para retomar a operação.";
    }

    const dadosErro = await resposta.json().catch(() => null);

    const mensagem = dadosErro?.erro || dadosErro?.error;

    if (typeof mensagem === "string") {
        return mensagem;
    }

    if (resposta.status === 429) {
        return "Limite de requisições atingido. Aguarde alguns minutos e tente novamente.";
    }

    if (resposta.status === 403) {
        return "Você não possui permissão para enviar imagens.";
    }

    if (resposta.status === 413) {
        return "O envio excede o limite de tamanho por requisição do servidor.";
    }

    return "Não foi possível enviar as fotografias. Tente novamente para retomar o envio.";
}

type OperacaoImagens = {
    id: string;
    fotos: { fotoId: string; url: string }[];
    resposta: { aviso?: string } | null;
};

export function useOperacaoImagens(tipo: "CADASTRO" | "EDICAO", veiculoId?: string) {
    const chave = `moveo:operacao:${tipo}:${veiculoId ?? ""}`;
    const operacaoRef = useRef<{ chave: string; id: string } | null>(null);

    function encerrar() {
        operacaoRef.current = null;
        try {
            sessionStorage.removeItem(chave);
        } catch {
            /* Armazenamento indisponível. */
        }
    }

    async function abrir(arquivos: File[]) {
        const fotos = await identificarFotos(arquivos);
        let salvo: string | null = null;
        try {
            salvo = sessionStorage.getItem(chave);
        } catch {
            /* A referência cobre a aba atual. */
        }
        const id =
            (operacaoRef.current?.chave === chave ? operacaoRef.current.id : salvo) ??
            crypto.randomUUID();
        operacaoRef.current = { chave, id };
        try {
            sessionStorage.setItem(chave, id);
        } catch {
            /* Armazenamento indisponível. */
        }
        const resposta = await adminFetch("/veiculos/operacoes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                id,
                tipo,
                fotoIds: fotos.map(({ fotoId }) => fotoId),
                ...(tipo === "EDICAO" ? { veiculoId: Number(veiculoId) } : {}),
            }),
        });
        if (!resposta.ok) {
            const mensagem = await mensagemUpload(resposta);
            if (
                resposta.status === 410 ||
                (resposta.status === 404 && mensagem === "Operação indisponível.")
            ) {
                encerrar();
            }
            throw new Error(mensagem);
        }
        const dados: OperacaoImagens = await resposta.json();
        if (dados.id !== id || !Array.isArray(dados.fotos)) {
            throw new Error("O servidor retornou uma operação de imagens inválida.");
        }
        return { operacao: dados, fotos };
    }

    return { abrir, encerrar };
}

async function hashHex(bytes: ArrayBuffer | Uint8Array<ArrayBuffer>) {
    const hash = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function enviarUmaFoto(arquivo: File, operacaoId: string, fotoId: string) {
    const formData = new FormData();
    formData.append("imagens", arquivo);
    const resposta = await adminFetch("/veiculos/upload-imagens", {
        method: "POST",
        headers: { "x-operacao-id": operacaoId, "x-foto-id": fotoId },
        body: formData,
    });
    if (!resposta.ok) {
        throw new Error(await mensagemUpload(resposta));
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
    const [url] = dados.urls;
    if (dados.urls.length !== 1 || url === undefined) {
        throw new Error("O servidor retornou uma quantidade de imagens diferente da enviada.");
    }
    return url;
}

async function identificarFotos(arquivos: File[]) {
    const ocorrencias = new Map<string, number>();
    const fotos: { arquivo: File; fotoId: string }[] = [];
    for (const arquivo of arquivos) {
        const conteudo = await hashHex(await arquivo.arrayBuffer());
        const ocorrencia = (ocorrencias.get(conteudo) ?? 0) + 1;
        ocorrencias.set(conteudo, ocorrencia);
        const chave = await hashHex(new TextEncoder().encode(`${conteudo}:${ocorrencia}`));
        const fotoId = `${chave.slice(0, 8)}-${chave.slice(8, 12)}-8${chave.slice(13, 16)}-8${chave.slice(17, 20)}-${chave.slice(20, 32)}`;
        fotos.push({ arquivo, fotoId });
    }
    return fotos;
}

export async function uploadImagensNoBackend(
    fotos: { arquivo: File; fotoId: string }[],
    operacao: OperacaoImagens
) {
    const prontas = new Map(operacao.fotos.map(({ fotoId, url }) => [fotoId, url]));
    const urls: string[] = [];
    for (const { arquivo, fotoId } of fotos) {
        const pronta = prontas.get(fotoId);
        urls.push(
            urlImagemValida(pronta) ? pronta : await enviarUmaFoto(arquivo, operacao.id, fotoId)
        );
    }
    return urls;
}
