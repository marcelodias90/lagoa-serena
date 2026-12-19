-- CreateEnum
CREATE TYPE "Perfil" AS ENUM ('SECRETARIA', 'EDITOR', 'JORNALISTA');

-- CreateEnum
CREATE TYPE "TipoPauta" AS ENUM ('EVENTO', 'INFORMATIVO');

-- CreateEnum
CREATE TYPE "StatusPauta" AS ENUM ('ENVIADA', 'EM_ANALISE', 'DEVOLVIDA', 'ACEITA', 'PUBLICADA', 'ARQUIVADA');

-- CreateEnum
CREATE TYPE "TipoEventoPauta" AS ENUM ('CRIADA', 'ANALISE_INICIADA', 'DEVOLVIDA', 'RESPONDIDA', 'ACEITA', 'REATRIBUIDA', 'PUBLICADA', 'ARQUIVADA');

-- CreateTable
CREATE TABLE "Secretaria" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,

    CONSTRAINT "Secretaria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Usuario" (
    "id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "perfil" "Perfil" NOT NULL,
    "secretariaId" TEXT,

    CONSTRAINT "Usuario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Feriado" (
    "id" TEXT NOT NULL,
    "data" DATE NOT NULL,
    "descricao" TEXT NOT NULL,

    CONSTRAINT "Feriado_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pauta" (
    "id" TEXT NOT NULL,
    "secretariaId" TEXT NOT NULL,
    "criadoPorId" TEXT NOT NULL,
    "tipo" "TipoPauta" NOT NULL,
    "titulo" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "dataEvento" DATE,
    "horaEvento" TEXT,
    "local" TEXT NOT NULL,
    "portaVozNome" TEXT NOT NULL,
    "portaVozTelefone" TEXT NOT NULL,
    "status" "StatusPauta" NOT NULL DEFAULT 'ENVIADA',
    "jornalistaId" TEXT,
    "linkPublicado" TEXT,
    "motivoArquivamento" TEXT,
    "foraAntecedencia" BOOLEAN NOT NULL DEFAULT false,
    "justificativaUrgencia" TEXT,
    "enviadaEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pauta_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PautaEvento" (
    "id" TEXT NOT NULL,
    "pautaId" TEXT NOT NULL,
    "tipo" "TipoEventoPauta" NOT NULL,
    "deStatus" "StatusPauta",
    "paraStatus" "StatusPauta" NOT NULL,
    "autorId" TEXT NOT NULL,
    "observacao" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PautaEvento_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Secretaria_nome_key" ON "Secretaria"("nome");

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_email_key" ON "Usuario"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Feriado_data_key" ON "Feriado"("data");

-- CreateIndex
CREATE INDEX "Pauta_secretariaId_status_idx" ON "Pauta"("secretariaId", "status");

-- CreateIndex
CREATE INDEX "Pauta_status_idx" ON "Pauta"("status");

-- CreateIndex
CREATE INDEX "Pauta_jornalistaId_idx" ON "Pauta"("jornalistaId");

-- CreateIndex
CREATE INDEX "Pauta_dataEvento_idx" ON "Pauta"("dataEvento");

-- CreateIndex
CREATE INDEX "PautaEvento_pautaId_createdAt_idx" ON "PautaEvento"("pautaId", "createdAt");

-- AddForeignKey
ALTER TABLE "Usuario" ADD CONSTRAINT "Usuario_secretariaId_fkey" FOREIGN KEY ("secretariaId") REFERENCES "Secretaria"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pauta" ADD CONSTRAINT "Pauta_secretariaId_fkey" FOREIGN KEY ("secretariaId") REFERENCES "Secretaria"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pauta" ADD CONSTRAINT "Pauta_criadoPorId_fkey" FOREIGN KEY ("criadoPorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pauta" ADD CONSTRAINT "Pauta_jornalistaId_fkey" FOREIGN KEY ("jornalistaId") REFERENCES "Usuario"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PautaEvento" ADD CONSTRAINT "PautaEvento_pautaId_fkey" FOREIGN KEY ("pautaId") REFERENCES "Pauta"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PautaEvento" ADD CONSTRAINT "PautaEvento_autorId_fkey" FOREIGN KEY ("autorId") REFERENCES "Usuario"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
