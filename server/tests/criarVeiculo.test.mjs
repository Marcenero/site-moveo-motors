import assert from "node:assert/strict";
import test from "node:test";

import { criarVeiculoComAuditoria } from "../src/services/criarVeiculo.ts";

const dados = {
    nome: "Veículo sintético",
    km: 100,
    cor: "Azul",
    final_placa: 1,
    estado_ipva: true,
    preco: 10000,
    ano: 2020,
    cambio: "Manual",
    motor: "1.0",
    combustivel: "Flex",
    descricao: "Exemplo sintético",
    outras_infos: [],
};

function criarBanco({ falharCriacao = false, falharAuditoria = false, imagens = [] } = {}) {
    const persistidos = { veiculos: [], auditorias: [] };
    let transacoes = 0;
    const prisma = {
        async $transaction(callback) {
            transacoes++;
            const pendentes = { veiculos: [], auditorias: [] };
            const tx = {
                auditorias: pendentes.auditorias,
                veiculo: {
                    async create({ data, include }) {
                        assert.deepEqual(include.imagens.orderBy, [{ ordem: "asc" }, { id: "asc" }]);
                        if (falharCriacao) throw new Error("falha sintética de criação");
                        const veiculo = {
                            ...data,
                            id: 42,
                            imagens: imagens.toSorted((a, b) => a.ordem - b.ordem || a.id - b.id),
                        };
                        pendentes.veiculos.push(veiculo);
                        return veiculo;
                    },
                },
            };
            const resultado = await callback(tx);
            persistidos.veiculos.push(...pendentes.veiculos);
            persistidos.auditorias.push(...pendentes.auditorias);
            return resultado;
        },
    };
    async function registrar(evento, tx) {
        assert.ok(tx?.veiculo, "a auditoria deve receber a mesma transação");
        if (falharAuditoria) throw new Error("falha sintética de auditoria");
        tx.auditorias.push(evento);
    }
    return { prisma, registrar, persistidos, contarTransacoes: () => transacoes };
}

test("criação salva um único evento mínimo na mesma transação", async () => {
    const banco = criarBanco();
    const veiculo = await criarVeiculoComAuditoria(banco.prisma, banco.registrar, dados, "admin-sintetico");
    assert.equal(veiculo.id, 42);
    assert.equal(banco.contarTransacoes(), 1);
    assert.equal(banco.persistidos.veiculos.length, 1);
    assert.deepEqual(banco.persistidos.auditorias, [{
        acao: "VEICULO_CRIADO",
        resultado: "SUCESSO",
        adminId: "admin-sintetico",
        veiculoId: 42,
    }]);
});

test("falha de criação não persiste veículo nem auditoria", async () => {
    const banco = criarBanco({ falharCriacao: true });
    await assert.rejects(criarVeiculoComAuditoria(banco.prisma, banco.registrar, dados, "admin-sintetico"));
    assert.deepEqual(banco.persistidos, { veiculos: [], auditorias: [] });
});

test("falha de auditoria reverte a criação e não persiste evento", async () => {
    const banco = criarBanco({ falharAuditoria: true });
    await assert.rejects(criarVeiculoComAuditoria(banco.prisma, banco.registrar, dados, "admin-sintetico"));
    assert.deepEqual(banco.persistidos, { veiculos: [], auditorias: [] });
});

test("criação retorna fotografias por ordem e desempata por ID mantendo os campos", async () => {
    const imagens = [
        { id: 3, ordem: 1, veiculoId: 42, url: "https://example.invalid/3.webp" },
        { id: 2, ordem: 0, veiculoId: 42, url: "https://example.invalid/2.webp" },
        { id: 1, ordem: 0, veiculoId: 42, url: "https://example.invalid/1.webp" },
    ];
    const banco = criarBanco({ imagens });
    const veiculo = await criarVeiculoComAuditoria(banco.prisma, banco.registrar, dados, "admin-sintetico");
    assert.deepEqual(veiculo.imagens, [imagens[2], imagens[1], imagens[0]]);
    assert.equal(banco.contarTransacoes(), 1);
    assert.equal(banco.persistidos.auditorias.length, 1);
});
