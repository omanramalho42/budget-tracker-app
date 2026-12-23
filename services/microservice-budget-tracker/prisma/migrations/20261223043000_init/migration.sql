-- índice de busca por trecho do nome
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "companies" (
    "cnpj" TEXT NOT NULL,
    "name" TEXT,
    "legal_name" TEXT NOT NULL,
    "cnae" TEXT,
    "activity" TEXT,
    "city" TEXT,
    "state" TEXT,
    "status" TEXT,
    "status_since" DATE,
    "fetched_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "street" TEXT,
    "number" TEXT,
    "district" TEXT,
    "postal_code" TEXT,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "geocoded_at" TIMESTAMPTZ,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("cnpj")
);

-- CreateTable
CREATE TABLE "catalog" (
    "user_id" TEXT NOT NULL,
    "cnpj" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "catalog_pkey" PRIMARY KEY ("user_id","cnpj")
);

-- CreateTable
CREATE TABLE "contributors" (
    "user_id" TEXT NOT NULL,
    "consented_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "synced_at" TIMESTAMPTZ,

    CONSTRAINT "contributors_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "observations" (
    "user_id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "cnpj" TEXT NOT NULL,
    "store_name" TEXT NOT NULL,
    "product" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "size" DOUBLE PRECISION,
    "size_unit" TEXT,
    "price_cents" INTEGER NOT NULL,
    "observed_on" DATE NOT NULL,

    CONSTRAINT "observations_pkey" PRIMARY KEY ("user_id","source_id")
);

-- CreateTable
CREATE TABLE "leases" (
    "name" TEXT NOT NULL,
    "until" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "leases_pkey" PRIMARY KEY ("name")
);

-- CreateIndex
CREATE INDEX "observations_key" ON "observations" USING GIN ("key" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "observations_cnpj" ON "observations"("cnpj", "observed_on" DESC);

-- AddForeignKey
ALTER TABLE "observations" ADD CONSTRAINT "observations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "contributors"("user_id") ON DELETE CASCADE ON UPDATE NO ACTION;

