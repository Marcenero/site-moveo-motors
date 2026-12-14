import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";

const ts = createRequire(import.meta.url)("typescript");
const fonte = readFileSync(
    new URL("../../client/src/components/estoque/listagem/VehicleCard.tsx", import.meta.url),
    "utf8"
);
const codigo = ts.transpileModule(fonte, {
    compilerOptions: {
        target: ts.ScriptTarget.ES2017,
        module: ts.ModuleKind.CommonJS,
        jsx: ts.JsxEmit.ReactJSX,
    },
}).outputText;

function montarCard({ urls = ["/capa.jpg", "/lateral.jpg", "/interior.jpg"], permiteHover = true } = {}) {
    const pendentes = new Map();
    const ouvintes = new Set();
    let sequencia = 0;
    let tempo = 0;
    let instancias = [];
    let contexto;
    let indice;
    let renderizarNovamente;
    const agendar = (fn, atraso) => {
        pendentes.set(++sequencia, { fn, quando: tempo + atraso });
        return sequencia;
    };
    const cancelar = (id) => pendentes.delete(id);
    const jsx = (type, props, key) => ({ type, props, key });
    const react = {
        useState(inicial) {
            return react.useReducer((_, valor) => valor, inicial);
        },
        useReducer(reducer, inicial) {
            const slots = contexto.slots;
            const posicao = indice++;
            if (!(posicao in slots)) slots[posicao] = inicial;
            return [slots[posicao], (acao) => {
                slots[posicao] = reducer(slots[posicao], acao);
                renderizarNovamente = true;
            }];
        },
        useEffect(efeito, deps) {
            const slot = contexto.efeitos[indice++] ??= {};
            if (slot.deps?.every((valor, i) => Object.is(valor, deps[i]))) return;
            slot.deps = deps;
            slot.executar = efeito;
        },
    };
    const module = { exports: {} };
    const imports = {
        react,
        "react/jsx-runtime": { jsx, jsxs: jsx },
        "next/image": { default: "imagem" },
        "next/link": { default: "link" },
        "lucide-react": { ChevronsRight: "setas" },
    };
    vm.runInNewContext(codigo, {
        module, exports: module.exports, require: (nome) => imports[nome],
        setTimeout: agendar, clearTimeout: cancelar,
        requestAnimationFrame: (fn) => agendar(fn, 16), cancelAnimationFrame: cancelar,
        window: { matchMedia: () => ({
            matches: permiteHover,
            addEventListener: (_, fn) => ouvintes.add(fn),
            removeEventListener: (_, fn) => ouvintes.delete(fn),
        }) },
    });
    const veiculo = { id: 7, nome: "Veículo sintético", ano: 2024, preco: 1, km: 1, cambio: "" };
    const trocarFotos = (novas) => { veiculo.imagens = novas.map((url, id) => ({ url, id })); };
    trocarFotos(urls);

    function desenhar(posicao, tipo, props, chave) {
        const anterior = instancias[posicao];
        if (anterior && anterior.chave !== chave) limpar(anterior);
        contexto = instancias[posicao] = anterior?.chave === chave && anterior
            ? anterior
            : { chave, slots: [], efeitos: [] };
        indice = 0;
        return tipo(props);
    }
    function limpar(instancia) {
        instancia.efeitos.forEach((slot) => slot.limpar?.());
    }
    function render() {
        let link, galeria;
        do {
            renderizarNovamente = false;
            link = desenhar(0, module.exports.default, { veiculo });
            const componente = link.props.children[0];
            galeria = desenhar(1, componente.type, componente.props, componente.key);
        } while (renderizarNovamente);
        instancias.forEach(({ efeitos }) => efeitos.forEach((slot) => {
            if (!slot.executar) return;
            slot.limpar?.();
            slot.limpar = slot.executar();
            slot.executar = null;
        }));
        return { link, imagens: Array.from(galeria.props.children[0], ({ props }) => props),
            pontos: Array.from(galeria.props.children[1]?.props?.children ?? [], ({ props }) => props.className) };
    }
    function avancar(ms) {
        const fim = tempo + ms;
        for (;;) {
            const [id, tarefa] = [...pendentes].sort((a, b) => a[1].quando - b[1].quando)[0] ?? [];
            if (!tarefa || tarefa.quando > fim) break;
            tempo = tarefa.quando;
            pendentes.delete(id);
            tarefa.fn();
            render();
        }
        tempo = fim;
        return render();
    }
    return {
        render, avancar, trocarFotos, pendentes, ouvintes,
        entrar: (pointerType = "mouse") => render().link.props.onPointerEnter({ pointerType }),
        sair: () => render().link.props.onPointerLeave(),
        desmontar: () => { instancias.forEach(limpar); instancias = []; },
    };
}

test("capa inicial, carregamento sob demanda, crossfade, indicadores e sequência circular", () => {
    const card = montarCard();
    assert.deepEqual(card.avancar(3000).imagens.map(({ src }) => src), ["/capa.jpg"]);
    card.entrar();
    card.render();
    const preparar = (origem, destino, pontoOrigem, pontoDestino) => {
        const { imagens, pontos } = card.avancar(2500);
        assert.deepEqual(imagens.map(({ src }) => src), [origem, destino]);
        assert.match(pontos[pontoOrigem], /w-6/);
        assert.match(imagens[1].className, /opacity-0/);
        assert.equal(imagens[1].alt, "");
        assert.equal(imagens[1].loading, "eager");
        card.avancar(5000);
        imagens[1].onLoad();
        card.render();
        const transicao = card.avancar(32);
        assert.match(transicao.imagens[1].className, /opacity-100/);
        assert.equal(transicao.imagens[1].style.transitionDuration, "400ms");
        assert.match(transicao.pontos[pontoOrigem], /w-6/);
        const fim = card.avancar(400);
        assert.deepEqual(fim.imagens.map(({ src }) => src), [destino]);
        assert.match(fim.pontos[pontoDestino], /w-6/);
    };
    preparar("/capa.jpg", "/lateral.jpg", 0, 1);
    preparar("/lateral.jpg", "/interior.jpg", 1, 2);
    preparar("/interior.jpg", "/capa.jpg", 2, 0);
    assert.equal(card.render().link.props.href, "/estoque/veiculo-sintetico-2024-7");
});

test("saída cancela carga obsoleta, reverte fade em andamento e volta à capa", () => {
    const card = montarCard();
    card.entrar(); card.render();
    const cargaObsoleta = card.avancar(2500).imagens[1].onLoad;
    card.sair(); card.render();
    card.entrar(); card.render();
    const novaCarga = card.avancar(2500).imagens[1];
    cargaObsoleta();
    assert.match(card.avancar(50).imagens[1].className, /opacity-0/);
    novaCarga.onLoad(); card.render(); card.avancar(32);
    card.sair();
    assert.match(card.render().imagens[1].className, /opacity-0/);
    assert.deepEqual(card.avancar(400).imagens.map(({ src }) => src), ["/capa.jpg"]);
    card.entrar(); card.render();
    card.avancar(2500).imagens[1].onLoad(); card.render(); card.avancar(432);
    card.sair(); card.render();
    const retorno = card.avancar(0).imagens;
    assert.deepEqual(retorno.map(({ src }) => src), ["/lateral.jpg", "/capa.jpg"]);
    retorno[1].onLoad(); card.render();
    assert.deepEqual(card.avancar(432).imagens.map(({ src }) => src), ["/capa.jpg"]);
    assert.equal(card.pendentes.size, 0);
});

test("falha é ignorada nas próximas voltas e a troca da lista invalida a transição", () => {
    const card = montarCard();
    card.entrar(); card.render();
    card.avancar(2500).imagens[1].onError(); card.render();
    const interior = card.avancar(2500).imagens[1];
    assert.equal(interior.src, "/interior.jpg");
    interior.onLoad(); card.render(); card.avancar(432);
    card.avancar(2500).imagens[1].onLoad(); card.render(); card.avancar(432);
    const callbackAntigo = card.avancar(2500).imagens[1].onLoad;
    card.trocarFotos(["/nova-capa.jpg", "/nova-lateral.jpg"]);
    assert.deepEqual(card.render().imagens.map(({ src }) => src), ["/nova-capa.jpg"]);
    callbackAntigo();
    assert.deepEqual(card.render().imagens.map(({ src }) => src), ["/nova-capa.jpg"]);
    card.desmontar();
    assert.equal(card.pendentes.size, 0);
    assert.equal(card.ouvintes.size, 0);
});

test("placeholder, foto única, toque e preferência de movimento não agendam rotação", () => {
    for (const [urls, permiteHover, ponteiro, capa] of [
        [[], true, "mouse", "/Moveo-motors3.jpeg"],
        [["/uma.jpg"], true, "mouse", "/uma.jpg"],
        [["/a.jpg", "/b.jpg"], false, "mouse", "/a.jpg"],
        [["/a.jpg", "/b.jpg"], true, "touch", "/a.jpg"],
    ]) {
        const card = montarCard({ urls, permiteHover });
        card.entrar(ponteiro); card.render();
        assert.equal(card.pendentes.size, 0);
        assert.deepEqual(card.avancar(5000).imagens.map(({ src }) => src), [capa]);
    }
});

test("falhas consecutivas de todas as fotos terminam no placeholder sem repetir requisições", () => {
    const card = montarCard();
    card.render().imagens[0].onError();
    assert.equal(card.render().imagens[0].src, "/Moveo-motors3.jpeg");
    card.entrar(); card.render();
    const lateral = card.avancar(2500).imagens[1];
    assert.equal(lateral.src, "/lateral.jpg");
    lateral.onError(); card.render();
    const interior = card.avancar(2500).imagens[1];
    assert.equal(interior.src, "/interior.jpg");
    interior.onError(); card.render();
    assert.equal(card.pendentes.size, 0);
    assert.deepEqual(card.avancar(60000).imagens.map(({ src }) => src), ["/Moveo-motors3.jpeg"]);
});

test("uma carga sem resposta vence sem apagar a capa e não pode promover um callback tardio", () => {
    const card = montarCard();
    card.entrar(); card.render();
    const lenta = card.avancar(2500).imagens[1];
    assert.equal(lenta.src, "/lateral.jpg");
    assert.equal(card.avancar(14999).imagens[0].src, "/capa.jpg");
    assert.deepEqual(card.avancar(1).imagens.map(({ src }) => src), ["/capa.jpg"]);
    const seguinte = card.avancar(2500).imagens[1];
    assert.equal(seguinte.src, "/interior.jpg");
    lenta.onLoad(); card.render();
    assert.match(card.avancar(32).imagens[1].className, /opacity-0/);
    card.sair(); card.render();
    assert.equal(card.pendentes.size, 0);
});
