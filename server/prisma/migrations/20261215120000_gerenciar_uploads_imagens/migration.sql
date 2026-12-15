BEGIN;

CREATE TYPE "TipoOperacaoVeiculo" AS ENUM ('CADASTRO', 'EDICAO');
CREATE TYPE "EstadoObjetoImagem" AS ENUM ('ENVIANDO', 'PRONTO', 'ASSOCIADO', 'DESCARTADO', 'EXCLUINDO', 'EXCLUIDO');

CREATE TABLE "OperacaoVeiculo" (
    "id" UUID NOT NULL,
    "adminId" TEXT NOT NULL,
    "tipo" "TipoOperacaoVeiculo" NOT NULL,
    "veiculoId" INTEGER,
    "criadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiraEm" TIMESTAMP(3) NOT NULL,
    "hashConfirmacao" TEXT,
    "resposta" JSONB,
    "fotosSelecionadas" UUID[] NOT NULL,
    CONSTRAINT "OperacaoVeiculo_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "OperacaoVeiculo_fotos_check" CHECK (cardinality("fotosSelecionadas") <= 20),
    CONSTRAINT "OperacaoVeiculo_alvo_check" CHECK (
        ("tipo" = 'CADASTRO' AND "veiculoId" IS NULL)
        OR ("tipo" = 'EDICAO' AND "veiculoId" IS NOT NULL AND "veiculoId" > 0)
    )
);

CREATE TABLE "ObjetoImagem" (
    "id" UUID NOT NULL,
    "operacaoId" UUID NOT NULL,
    "fotoId" UUID NOT NULL,
    "bucket" TEXT NOT NULL,
    "caminho" TEXT NOT NULL,
    "conteudoHash" TEXT NOT NULL,
    "estado" "EstadoObjetoImagem" NOT NULL DEFAULT 'ENVIANDO',
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "leaseAte" TIMESTAMP(3),
    "limparApos" TIMESTAMP(3),
    "tentativas" INTEGER NOT NULL DEFAULT 0,
    "ultimaFalha" TEXT,
    "verificacaoFinal" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "ObjetoImagem_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ObjetoImagem_operacaoId_fkey"
        FOREIGN KEY ("operacaoId") REFERENCES "OperacaoVeiculo"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "ObjetoImagem_bucket_caminho_key" ON "ObjetoImagem"("bucket", "caminho");
CREATE INDEX "ObjetoImagem_operacaoId_fotoId_idx" ON "ObjetoImagem"("operacaoId", "fotoId");
CREATE UNIQUE INDEX "ObjetoImagem_foto_ativa_key" ON "ObjetoImagem"("operacaoId", "fotoId")
    WHERE "estado" IN ('ENVIANDO', 'PRONTO');
CREATE INDEX "ObjetoImagem_estado_limparApos_id_idx" ON "ObjetoImagem"("estado", "limparApos", "id");

ALTER TABLE "ImagemVeiculo" ADD COLUMN "objetoImagemId" UUID;
CREATE INDEX "ImagemVeiculo_objetoImagemId_idx" ON "ImagemVeiculo"("objetoImagemId");
ALTER TABLE "ImagemVeiculo" ADD CONSTRAINT "ImagemVeiculo_objetoImagemId_fkey"
    FOREIGN KEY ("objetoImagemId") REFERENCES "ObjetoImagem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- O worker e a criação de referências usam a mesma linha e a mesma trava.
-- Escrituras legadas de ordem preservam a URL. Novas URLs gerenciadas exigem vínculo.
CREATE FUNCTION "validar_objeto_imagem_associado"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
    objeto "ObjetoImagem"%ROWTYPE;
BEGIN
    IF NEW."objetoImagemId" IS NULL THEN
        IF NEW."url" LIKE '%/storage/v1/object/public/Imagens/veiculos/v2/%' THEN
            RAISE EXCEPTION 'O caminho gerenciado exige um objeto registrado';
        END IF;
        RETURN NEW;
    END IF;
    SELECT * INTO objeto FROM "ObjetoImagem" WHERE "id" = NEW."objetoImagemId" FOR UPDATE;
    IF NOT FOUND OR objeto."estado" <> 'ASSOCIADO'
        OR objeto."bucket" <> 'Imagens'
        OR right(NEW."url", length('/storage/v1/object/public/Imagens/' || objeto."caminho"))
            <> ('/storage/v1/object/public/Imagens/' || objeto."caminho") THEN
        RAISE EXCEPTION 'O objeto de imagem não está disponível para associação';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER "ImagemVeiculo_validar_objeto_associado"
    BEFORE INSERT OR UPDATE OF "objetoImagemId", "url" ON "ImagemVeiculo"
    FOR EACH ROW EXECUTE FUNCTION "validar_objeto_imagem_associado"();

COMMIT;
