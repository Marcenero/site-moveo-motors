import assert from "node:assert/strict";
import { randomUUID, webcrypto } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

const ts = createRequire(import.meta.url)("typescript");

function compilar(caminho) {
    const fonte = readFileSync(new URL(caminho, import.meta.url), "utf8");
    return ts.transpileModule(fonte, {
        compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
}

const cadastroJs = compilar("../../client/src/app/admin/cadastro/page.tsx");
const edicaoJs = compilar("../../client/src/app/admin/editar/[id]/page.tsx");
const galeriaJs = compilar("../../client/src/components/admin/veiculos/GaleriaOrdenavel.tsx");
const imagensJs = compilar("../../client/src/lib/imagensVeiculo.ts");

function carregar(js, imports, globals = {}) {
    const module = { exports: {} };
    vm.runInNewContext(js, {
        module,
        exports: module.exports,
        require: (nome) => imports[nome],
        ...globals,
    });
    return module.exports;
}

const jsx = (type, props) => ({ type, props });
const runtime = { "react/jsx-runtime": { jsx, jsxs: jsx } };
const galerias = carregar(galeriaJs, {
    ...runtime,
    "next/image": { default: "imagem" },
    "@dnd-kit/react": { DragDropProvider: "drag-drop" },
    "@dnd-kit/react/sortable": { useSortable: () => ({}), isSortable: (source) => source != null },
});

function* buscar(no, condicao) {
    if (Array.isArray(no)) {
        for (const filho of no) yield* buscar(filho, condicao);
    } else if (no?.props) {
        if (condicao(no)) yield no;
        yield* buscar(no.props.children, condicao);
    }
}

const encontrar = (no, condicao) => [...buscar(no, condicao)][0];
const foto = (nome, tipo = "image/jpeg", tamanho = 1) =>
    new File([new Uint8Array(tamanho)], nome, { type: tipo });
const urlFoto = (nome) => `https://storage.example.invalid/${nome}`;
const uploads = (nomes) =>
    nomes.map((nome) => ({
        caminho: "/veiculos/upload-imagens",
        arquivos: [nome],
    }));

function montarFormulario({
    editar = false,
    imagensExistentes = [],
    persistencia = {
        sessao: new Map(),
        operacoes: new Map(),
    },
} = {}) {
    const estado = [];
    const efeitos = [];
    const revogadas = [];
    const requisicoes = [];
    const respostasUpload = [];
    const respostasCadastro = [];
    const chavesConfirmadas = [];
    let indice = 0;
    let montado = false;
    class UrlPreview extends URL {
        static createObjectURL() {
            return `blob:${randomUUID()}`;
        }
        static revokeObjectURL(url) {
            revogadas.push(url);
        }
    }
    class Formulario extends FormData {
        constructor() {
            super();
            this.set("nome", "Veículo sintético");
        }
    }

    const react = {
        useState(inicial) {
            const posicao = indice++;
            if (!montado) estado[posicao] = inicial;
            return [
                estado[posicao],
                (valor) => {
                    estado[posicao] = typeof valor === "function" ? valor(estado[posicao]) : valor;
                },
            ];
        },
        useRef(inicial) {
            const posicao = indice++;
            if (!montado) estado[posicao] = { current: inicial };
            return estado[posicao];
        },
        useEffect(efeito) {
            if (!montado) efeitos.push(efeito());
        },
    };
    const api = {
        async adminFetch(caminho, { method, body, headers }) {
            if (caminho === "/veiculos/operacoes") {
                const { id, fotoIds } = JSON.parse(body);
                if (!persistencia.operacoes.has(id)) {
                    persistencia.operacoes.set(id, { prontas: new Map(), resposta: null });
                }
                const operacao = persistencia.operacoes.get(id);
                const fotos = fotoIds
                    .filter((fotoId) => operacao.prontas.has(fotoId))
                    .map((fotoId) => ({ fotoId, url: operacao.prontas.get(fotoId) }));
                return Response.json({ id, fotos, resposta: operacao.resposta });
            }
            if (caminho === "/veiculos/upload-imagens") {
                const arquivos = body.getAll("imagens").map(({ name }) => name);
                requisicoes.push({ caminho, arquivos });
                const resposta = respostasUpload.shift();
                if (resposta && resposta !== "perdida") return resposta;
                const urls = arquivos.map(urlFoto);
                persistencia.operacoes
                    .get(headers["x-operacao-id"])
                    .prontas.set(headers["x-foto-id"], urls[0]);
                if (resposta === "perdida") throw new Error("Resposta do upload perdida");
                return Response.json({ urls });
            }
            requisicoes.push({
                caminho,
                imagens: JSON.parse(body).imagens,
                ...(editar && { method }),
            });
            chavesConfirmadas.push(headers["x-operacao-id"]);
            if (respostasCadastro[0] === "perdida") {
                respostasCadastro.shift();
                persistencia.operacoes.get(headers["x-operacao-id"]).resposta = { ok: true };
                throw new Error("Conexão encerrada após o commit");
            }
            return respostasCadastro.shift() ?? Response.json({}, { status: 201 });
        },
    };
    const globals = {
        Error,
        URL: UrlPreview,
        crypto: webcrypto,
        TextEncoder,
        sessionStorage: {
            getItem: (chave) => persistencia.sessao.get(chave) ?? null,
            setItem: (chave, valor) => persistencia.sessao.set(chave, valor),
            removeItem: (chave) => persistencia.sessao.delete(chave),
        },
        FormData: Formulario,
        fetch: async () =>
            Response.json({ veiculo: { imagens: imagensExistentes, outras_infos: [] } }),
    };
    const imagens = carregar(imagensJs, { react, "./adminFetch": api }, globals);
    const raiz = editar ? "../../../.." : "../../..";
    const { default: FormularioVeiculo } = carregar(
        editar ? edicaoJs : cadastroJs,
        {
            ...runtime,
            react,
            "next/navigation": {
                useRouter: () => ({ push() {} }),
                useParams: () => ({ id: "42" }),
            },
            "next/link": { default: "link" },
            "lucide-react": { ArrowLeft: "seta" },
            [`${raiz}/components/admin/veiculos/GaleriaOrdenavel`]: galerias,
            [`${raiz}/lib/logger`]: { logError() {} },
            [`${raiz}/lib/env.client`]: { getPublicApiUrl: () => "https://example.invalid" },
            [`${raiz}/lib/adminFetch`]: api,
            [`${raiz}/lib/imagensVeiculo`]: imagens,
        },
        globals
    );

    function render() {
        indice = 0;
        const arvore = FormularioVeiculo();
        montado = true;
        return arvore;
    }

    const galeria = () => encontrar(render(), (no) => no.type === galerias.GaleriaOrdenavel);
    const botao = (texto) =>
        encontrar(render(), (no) => no.type === "button" && no.props.children === texto).props
            .onClick;

    return {
        render,
        galeria,
        revogadas,
        requisicoes,
        respostasUpload,
        respostasCadastro,
        chavesConfirmadas,
        persistencia,
        desmontar: () => efeitos.forEach((limpar) => limpar?.()),
        fotos: () => Array.from(galeria().props.fotos),
        adicionar(...arquivos) {
            const input = encontrar(render(), (no) => no.props.type === "file");
            assert.equal(input.props.disabled, false);
            input.props.onChange({ target: { files: arquivos, value: "seleção" } });
        },
        revisar() {
            encontrar(render(), (no) => no.type === "form").props.onSubmit({ preventDefault() {} });
            const revisao = encontrar(render(), (no) => no.type === galerias.GaleriaRevisao);
            return galerias.GaleriaRevisao(revisao.props);
        },
        voltar: () => botao("Voltar e editar")(),
        confirmar: () => botao(editar ? "Confirmar alterações" : "Confirmar cadastro")(),
    };
}

const montarCadastro = () => montarFormulario();

function moverPorBotao(galeria, indice, direcao) {
    const item = encontrar(galeria, (no) => no.props.index === indice);
    const botao = encontrar(item.type(item.props), (no) =>
        no.props["aria-label"]?.endsWith(direcao)
    );
    assert.equal(botao.props.disabled, false);
    botao.props.onClick();
}

test("cadastro sem fotografias pula o upload e com uma fotografia envia sua URL", async () => {
    for (const nomes of [[], ["capa.jpg"]]) {
        const cadastro = montarCadastro();
        if (nomes.length) cadastro.adicionar(foto(nomes[0]));
        cadastro.revisar();
        await cadastro.confirmar();
        assert.equal(cadastro.requisicoes.length, nomes.length + 1);
        assert.deepEqual(cadastro.requisicoes.at(-1), {
            caminho: "/veiculos",
            imagens: nomes.map(urlFoto),
        });
    }
});

test("múltiplos lotes, drag, botão, remoção da capa e retorno da revisão preservam a ordem do envio", async () => {
    const cadastro = montarCadastro();
    cadastro.adicionar(foto("a.jpg"), foto("b.png", "image/png"));
    cadastro.adicionar(foto("c.webp", "image/webp"), foto("d.jpg"));
    const [a, b, c, d] = cadastro.fotos();
    const renderGaleria = () => galerias.GaleriaOrdenavel(cadastro.galeria().props);
    renderGaleria().props.onDragEnd({ operation: { source: { initialIndex: 3, index: 0 } } });
    assert.deepEqual(cadastro.fotos(), [d, a, b, c]);
    moverPorBotao(renderGaleria(), 3, "trás");
    assert.deepEqual(cadastro.fotos(), [d, a, c, b]);
    assert.deepEqual(cadastro.revogadas, []);
    cadastro.galeria().props.remover(d.chave);
    assert.deepEqual(cadastro.revogadas, [d.url]);
    const revisao = cadastro.revisar();
    const cards = Array.from(revisao.props.children);
    const capa = encontrar(cards[0], (no) => no.props.children === "Foto principal");
    assert.ok(capa);
    const imagensRevisadas = Array.from(
        buscar(revisao, (no) => no.type === "imagem"),
        (no) => no.props.src
    );
    assert.deepEqual(imagensRevisadas, [a.url, c.url, b.url]);
    cadastro.voltar();
    assert.deepEqual(cadastro.fotos(), [a, c, b]);
    cadastro.revisar();
    await cadastro.confirmar();
    const ordem = ["a.jpg", "c.webp", "b.png"];
    assert.deepEqual(cadastro.requisicoes, [
        ...uploads(ordem),
        { caminho: "/veiculos", imagens: ordem.map(urlFoto) },
    ]);
    cadastro.desmontar();
    assert.deepEqual(new Set(cadastro.revogadas), new Set([a.url, b.url, c.url, d.url]));
    assert.equal(cadastro.revogadas.length, 4);
});

test("aceita exatamente 20 fotos e rejeita excedentes, formatos inválidos e tamanho acima de 5 MB", async () => {
    const cadastro = montarCadastro();
    cadastro.adicionar(
        foto("a.jpg", "image/jpeg", 5 * 1024 * 1024),
        foto("grande.jpg", "image/jpeg", 5 * 1024 * 1024 + 1),
        foto("vazia.jpg", "image/jpeg", 0),
        foto("animada.gif", "image/gif")
    );
    assert.deepEqual(
        cadastro.fotos().map(({ arquivo }) => arquivo.name),
        ["a.jpg"]
    );
    assert.match(
        encontrar(cadastro.render(), (no) => no.props.role === "alert").props.children,
        /5 MB/
    );
    cadastro.adicionar(...Array.from({ length: 19 }, (_, i) => foto(`${i}.jpg`)));
    assert.equal(cadastro.fotos().length, 20);
    assert.ok(encontrar(cadastro.render(), (no) => no.props.role === "status"));
    cadastro.adicionar(foto("extra.jpg"));
    assert.equal(cadastro.fotos().length, 20);
    assert.match(
        encontrar(cadastro.render(), (no) => no.props.role === "alert").props.children,
        /excedentes/
    );
    cadastro.revisar();
    await cadastro.confirmar();
    assert.equal(cadastro.requisicoes.slice(0, -1).flatMap(({ arquivos }) => arquivos).length, 20);
    assert.equal(cadastro.requisicoes.at(-1).imagens.length, 20);
});

test("falhas no upload bloqueiam o POST e permitem nova tentativa na mesma ordem", async () => {
    const cadastro = montarCadastro();
    cadastro.adicionar(foto("a.jpg"), foto("b.jpg"));
    moverPorBotao(galerias.GaleriaOrdenavel(cadastro.galeria().props), 1, "trás");
    cadastro.revisar();
    const falhas = [
        [Response.json({ erro: "Falha simulada" }, { status: 500 }), /Falha simulada/],
        [
            Response.json(
                {
                    erro: "Limite de uploads atingido. Aguarde 42 segundos e tente novamente.",
                },
                {
                    status: 429,
                }
            ),
            /Aguarde 42 segundos/,
        ],

        [
            new Response("Too Many Requests", {
                status: 429,
            }),
            /Limite de requisições atingido/,
        ],
        [
            Response.json({ erro: "Uma das imagens excede o limite de 5 MB." }, { status: 413 }),
            /limite de 5 MB/,
        ],
        [new Response("FUNCTION_PAYLOAD_TOO_LARGE", { status: 413 }), /tamanho por requisição/],
        [Response.json({ urls: [] }), /quantidade de imagens/],
        [Response.json({ urls: ["blob:preview"] }), /lista de imagens inválida/],
    ];
    for (const [falha, mensagem] of falhas) {
        cadastro.respostasUpload.push(falha);
        const envio = cadastro.confirmar();
        assert.equal(cadastro.galeria().props.desabilitado, true);
        await envio;
        const alerta = encontrar(cadastro.render(), (no) => no.props.role === "alert");
        assert.match(alerta.props.children, mensagem);
        assert.ok(
            cadastro.requisicoes.every(({ caminho }) => caminho === "/veiculos/upload-imagens")
        );
    }
    const envio = cadastro.confirmar();
    const bloqueado = encontrar(cadastro.render(), (no) => no.props.children === "Cadastrando...");
    assert.equal(bloqueado.props.disabled, true);
    await bloqueado.props.onClick();
    await envio;
    const ordem = ["b.jpg", "a.jpg"];
    assert.deepEqual(
        cadastro.requisicoes.slice(0, -1),
        uploads([...Array(falhas.length).fill("b.jpg"), ...ordem])
    );
    assert.deepEqual(cadastro.requisicoes.at(-1).imagens, ordem.map(urlFoto));
});

test("galeria compartilhada mantém IDs de fotos existentes ao misturá-las com novas", () => {
    const existente = { chave: "existente-7", id: 7, url: urlFoto("antiga.webp") };
    const nova = { chave: "nova", url: "blob:nova", arquivo: foto("nova.jpg") };
    let fotos = [existente, nova];
    const props = {
        fotos,
        setFotos: (atualizar) => {
            fotos = atualizar(fotos);
        },
        remover() {},
    };
    moverPorBotao(galerias.GaleriaOrdenavel(props), 0, "frente");
    assert.deepEqual(Array.from(fotos), [nova, existente]);
    const arraste = galerias.GaleriaOrdenavel({ ...props, fotos, desabilitado: true });
    arraste.props.onDragEnd({ operation: { source: { initialIndex: 0, index: 1 } } });
    assert.deepEqual(Array.from(fotos), [nova, existente]);
});

test("falha no POST mantém a revisão e a ordem para nova confirmação", async () => {
    const cadastro = montarCadastro();
    cadastro.adicionar(foto("a.jpg"), foto("b.jpg"));
    moverPorBotao(galerias.GaleriaOrdenavel(cadastro.galeria().props), 1, "trás");
    cadastro.revisar();
    assert.ok(encontrar(cadastro.render(), (no) => no.props.inert));
    cadastro.respostasCadastro.push(Response.json({ erro: "Falha no cadastro" }, { status: 500 }));
    await cadastro.confirmar();
    const dialogo = encontrar(cadastro.render(), (no) => no.props.role === "dialog");
    assert.equal(
        encontrar(dialogo, (no) => no.props.role === "alert").props.children,
        "Falha no cadastro"
    );
    assert.deepEqual(cadastro.revogadas, []);
    await cadastro.confirmar();
    const ordem = ["b.jpg", "a.jpg"];
    assert.deepEqual(cadastro.requisicoes, [
        ...uploads(ordem),
        { caminho: "/veiculos", imagens: ordem.map(urlFoto) },
        { caminho: "/veiculos", imagens: ordem.map(urlFoto) },
    ]);
    assert.equal(new Set(cadastro.chavesConfirmadas).size, 1);
});

test("edição rejeita contagem e URLs inválidas e mantém IDs, ordem e envio único na nova tentativa", async () => {
    const edicao = montarFormulario({
        editar: true,
        imagensExistentes: [{ id: 7, url: urlFoto("existente.webp") }],
    });
    edicao.render();
    await new Promise(setImmediate);
    edicao.adicionar(foto("a.jpg"), foto("b.jpg"));
    const [existente, a, b] = edicao.fotos();
    moverPorBotao(galerias.GaleriaOrdenavel(edicao.galeria().props), 1, "trás");
    assert.deepEqual(edicao.fotos(), [a, existente, b]);
    edicao.revisar();
    for (const urls of [[], ["blob:preview"]]) {
        edicao.respostasUpload.push(Response.json({ urls }));
        await edicao.confirmar();
        assert.ok(
            edicao.requisicoes.every(({ caminho }) => caminho === "/veiculos/upload-imagens")
        );
        const dialogo = encontrar(edicao.render(), (no) => no.props.role === "dialog");
        assert.ok(encontrar(dialogo, (no) => no.props.role === "alert"));
    }
    const envio = edicao.confirmar();
    const bloqueado = encontrar(edicao.render(), (no) => no.props.children === "Salvando...");
    assert.equal(bloqueado.props.disabled, true);
    await bloqueado.props.onClick();
    await envio;
    assert.deepEqual(edicao.requisicoes, [
        ...uploads(["a.jpg", "a.jpg", "a.jpg", "b.jpg"]),
        {
            caminho: "/veiculos/42",
            method: "PATCH",
            imagens: [{ url: urlFoto("a.jpg") }, { id: 7 }, { url: urlFoto("b.jpg") }],
        },
    ]);
    edicao.galeria().props.remover(a.chave);
    edicao.desmontar();
    assert.deepEqual(edicao.revogadas, [a.url, b.url]);
});

test("cadastro retoma uma confirmação com resposta perdida após remontar a página", async () => {
    const cadastro = montarCadastro();
    cadastro.adicionar(foto("a.jpg"));
    cadastro.revisar();
    cadastro.respostasCadastro.push("perdida");
    await cadastro.confirmar();
    assert.deepEqual(cadastro.requisicoes, [
        ...uploads(["a.jpg"]),
        {
            caminho: "/veiculos",
            imagens: [urlFoto("a.jpg")],
        },
    ]);
    cadastro.desmontar();

    const retomado = montarFormulario({ persistencia: cadastro.persistencia });
    retomado.revisar();
    await retomado.confirmar();
    assert.deepEqual(retomado.requisicoes, []);
    assert.equal(cadastro.persistencia.operacoes.size, 1);
    assert.equal(cadastro.persistencia.sessao.size, 0);
});

test("upload com resposta perdida retoma apenas a foto que ainda não está pronta", async () => {
    const cadastro = montarCadastro();
    cadastro.adicionar(foto("a.jpg"), foto("b.jpg", "image/jpeg", 2));
    cadastro.revisar();
    cadastro.respostasUpload.push("perdida");
    await cadastro.confirmar();
    assert.deepEqual(cadastro.requisicoes, uploads(["a.jpg"]));
    await cadastro.confirmar();
    assert.deepEqual(cadastro.requisicoes, [
        ...uploads(["a.jpg", "b.jpg"]),
        { caminho: "/veiculos", imagens: [urlFoto("a.jpg"), urlFoto("b.jpg")] },
    ]);
});

test("edição conta imagens existentes no limite e libera vaga após remoção", async () => {
    const imagensExistentes = Array.from({ length: 19 }, (_, i) => ({
        id: i + 1,
        url: urlFoto(`${i + 1}.webp`),
    }));
    const edicao = montarFormulario({ editar: true, imagensExistentes });
    edicao.render();
    await new Promise(setImmediate);
    edicao.adicionar(foto("nova.png", "image/png"), foto("excedente.jpg"));
    assert.equal(edicao.fotos().length, 20);
    assert.equal(edicao.fotos().at(-1).arquivo.name, "nova.png");

    edicao.galeria().props.remover("existente-1");
    assert.deepEqual(edicao.revogadas, []);
    edicao.adicionar(foto("nova.webp", "image/webp"));
    assert.equal(edicao.fotos().length, 20);
    assert.equal(edicao.fotos().at(-1).arquivo.name, "nova.webp");
});
