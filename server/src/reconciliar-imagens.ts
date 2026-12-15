import "dotenv/config";
import { BUCKET_IMAGENS } from "./services/caminhosImagens.js";
import { prisma } from "./services/prisma.js";
import { reconciliarImagens, relatarLegado } from "./services/reconciliarImagens.js";
import { supabase } from "./services/supabase.js";

const argumentos = process.argv.slice(2);
const executar = argumentos.includes("--executar");
const inventario = argumentos.includes("--inventario-legado");
try {
    if (argumentos.length > 1 || argumentos.some((argumento) =>
        argumento !== "--executar" && argumento !== "--inventario-legado"
    )) {
        throw new Error("Argumento desconhecido.");
    }
    if (executar && process.env.LIMPEZA_IMAGENS_AUTOMATICA !== "true") {
        throw new Error("Execução bloqueada. Use o relatório ou habilite a limpeza após homologação.");
    }
    const storage = supabase.storage.from(BUCKET_IMAGENS);
    const resultado = inventario
        ? await relatarLegado(prisma, storage, storage.getPublicUrl("").data.publicUrl)
        : await reconciliarImagens(prisma, storage, executar);
    console.log(JSON.stringify(resultado, null, 2));
    if ("pendentes" in resultado && resultado.pendentes) process.exitCode = 1;
} catch {
    console.error("A reconciliação não foi concluída. Confira os argumentos, a autorização e a conexão.");
    process.exitCode = 1;
} finally {
    await prisma.$disconnect();
}
