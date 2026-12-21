// Centraliza a consulta à API, a validação dos dados, o controle de timeout e cancelamento de requisições
import type { VeiculoCatalogo } from "../types/veiculo";

export type EstadoCatalogo =
    | { status: "carregando" }
    | { status: "sucesso"; veiculos: VeiculoCatalogo[] }
    | { status: "erro" };

type CodigoFalha = "timeout" | "http" | "payload" | "rede";

export class FalhaCatalogo extends Error {
    readonly codigo: CodigoFalha;
    readonly status?: number;

    constructor(codigo: CodigoFalha, status?: number) {
        super("Não foi possível carregar o catálogo.");
        this.name = "FalhaCatalogo";
        this.codigo = codigo;
        this.status = status;
    }
}

function objeto(valor: unknown): valor is Record<string, unknown> {
    return typeof valor === "object" && valor !== null && !Array.isArray(valor);
}

function inteiro(valor: unknown): valor is number {
    return typeof valor === "number" && Number.isSafeInteger(valor);
}

function numeroNaoNegativo(valor: unknown): valor is number {
    return typeof valor === "number" && Number.isFinite(valor) && valor >= 0;
}

function urlImagem(valor: unknown): valor is string {
    if (typeof valor !== "string" || !valor.trim() || valor !== valor.trim()) return false;
    if (valor.startsWith("/") && !valor.startsWith("//") && !valor.includes("\\")) return true;

    try {
        const url = new URL(valor);

        return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password;
    } 
    catch {
        return false;
    }
}

// Valida os campos necessários à renderização e aos filtros, sem exigir campos administrativos.
function veiculoValido(valor: unknown): valor is VeiculoCatalogo {
    return objeto(valor) &&
        inteiro(valor.id) && valor.id > 0 &&
        typeof valor.nome === "string" && valor.nome.trim().length > 0 &&
        inteiro(valor.ano) && valor.ano > 0 &&
        numeroNaoNegativo(valor.preco) &&
        inteiro(valor.km) && valor.km >= 0 &&
        typeof valor.cambio === "string" &&
        typeof valor.combustivel === "string" &&
        typeof valor.estado_ipva === "boolean" &&
        Array.isArray(valor.imagens) &&
        valor.imagens.every((imagem: unknown) => objeto(imagem) &&
            inteiro(imagem.id) && imagem.id > 0 && urlImagem(imagem.url));
}

export function validarCatalogo(dados: unknown): VeiculoCatalogo[] {
    // Preserva compatibilidade com o formato antigo de lista direta.
    const lista: unknown = Array.isArray(dados) ? dados :
        objeto(dados) && (!("ok" in dados) || dados.ok === true) ? dados.veiculos : undefined;

    if (!Array.isArray(lista) || !lista.every(veiculoValido)) {
        throw new FalhaCatalogo("payload");
    }

    if (new Set(lista.map(veiculo => veiculo.id)).size !== lista.length) {
        throw new FalhaCatalogo("payload");
    }

    if (objeto(dados) && "total" in dados && dados.total !== lista.length) {
        throw new FalhaCatalogo("payload");
    }

    return lista;
}

export function estadoExibicao(estado: EstadoCatalogo, quantidadeFiltrada?: number) {
    if (estado.status !== "sucesso") return estado.status;
    if (estado.veiculos.length === 0) return "vazio";

    return quantidadeFiltrada === 0 ? "sem-resultados" : "veiculos";
}

export async function buscarCatalogo(
    apiUrl: string,
    signal: AbortSignal,
    timeoutMs = 20_000,
    requisitar: typeof fetch = fetch
): Promise<VeiculoCatalogo[]> {
    if (signal.aborted) throw new DOMException("Consulta cancelada", "AbortError");

    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let cancelar = () => {};

    // O limite inclui tanto a resposta HTTP quanto a leitura do corpo.
    const interrupcao = new Promise<never>((_, reject) => {
        cancelar = () => {
            reject(new DOMException("Consulta cancelada", "AbortError"));
            controller.abort();
        };

        timeout = setTimeout(() => {
            reject(new FalhaCatalogo("timeout"));
            controller.abort();
        }, timeoutMs);

        signal.addEventListener("abort", cancelar, { once: true });

        if (signal.aborted) cancelar();
    });

    async function consultar() {
        let resposta: Response;

        try {
            resposta = await requisitar(`${apiUrl}/veiculos`, {
                signal: controller.signal,
                cache: "no-store",
            });
        } 
        catch {
            throw new FalhaCatalogo("rede");
        }

        if (!resposta.ok) throw new FalhaCatalogo("http", resposta.status);

        let dados: unknown;

        try {
            dados = await resposta.json();
        } 
        catch {
            throw new FalhaCatalogo("payload");
        }

        return validarCatalogo(dados);
    }

    try {
        return await Promise.race([interrupcao, consultar()]);
    } 
    finally {
        clearTimeout(timeout);
        signal.removeEventListener("abort", cancelar);
    }
}

// Uma nova consulta cancela a anterior. Só a última tentativa pode publicar resultados.
export function criarCarregadorCatalogo(buscar: (signal: AbortSignal) => Promise<VeiculoCatalogo[]>) {
    let atual: AbortController | undefined;

    function cancelar() {
        const anterior = atual;
        atual = undefined;
        anterior?.abort();
    }

    async function carregar(publicar: (estado: EstadoCatalogo) => void, registrar: (error: unknown) => void) {
        cancelar();

        const consulta = new AbortController();
        atual = consulta;

        try {
            const veiculos = await buscar(consulta.signal);

            if (atual === consulta) publicar({ status: "sucesso", veiculos });
        } 
        catch (error) {
            if (atual === consulta) {
                registrar(error);
                publicar({ status: "erro" });
            }
        } 
        finally {
            if (atual === consulta) atual = undefined;
        }
    }

    return { carregar, cancelar };
}