import { Router } from "express";

import { registrarListagem, registrarDetalhe } from "./catalogo.js";

import { registrarOperacoes } from "./operacoes.js";
import { registrarCadastro } from "./cadastro.js";
import { registrarUpload } from "./imagens.js";

import { registrarHistoricoVendas, registrarVenda } from "./vendas.js";

import { registrarEdicao } from "./edicao.js";

const router = Router();

// Preserva a ordem e o mesmo Router dos endpoints originais.
registrarListagem(router);
registrarOperacoes(router);
registrarCadastro(router);
registrarUpload(router);
registrarHistoricoVendas(router);
registrarDetalhe(router);
registrarEdicao(router);
registrarVenda(router);

export default router;
