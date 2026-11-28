-- CreateEnum
CREATE TYPE "exception_type" AS ENUM ('missing_credit', 'short_credit', 'excess_credit', 'duplicate_credit', 'late_settlement', 'orphan_credit', 'ambiguous_match');

-- CreateEnum
CREATE TYPE "language" AS ENUM ('en', 'hinglish');

-- CreateTable
CREATE TABLE "reconciliation_runs" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "statement_end_date" DATE NOT NULL,
    "language" "language" NOT NULL,
    "total_settlements" INTEGER NOT NULL,
    "matched_count" INTEGER NOT NULL,
    "clean_match_count" INTEGER NOT NULL,
    "pending_count" INTEGER NOT NULL,
    "exception_count" INTEGER NOT NULL,
    "total_at_risk_paise" BIGINT NOT NULL,
    "total_over_received_paise" BIGINT NOT NULL,
    "total_unverified_paise" BIGINT NOT NULL,

    CONSTRAINT "reconciliation_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reconciliation_exceptions" (
    "run_id" UUID NOT NULL,
    "exception_id" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "type" "exception_type" NOT NULL,
    "amount_at_risk_paise" BIGINT NOT NULL,
    "settlement_ref" TEXT,
    "bank_ref" TEXT,
    "candidate_bank_refs" TEXT[],
    "settlement_date" DATE,
    "bank_date" DATE,
    "explanation" TEXT,

    CONSTRAINT "reconciliation_exceptions_pkey" PRIMARY KEY ("run_id","exception_id")
);

-- CreateIndex
CREATE INDEX "reconciliation_runs_created_at_idx" ON "reconciliation_runs"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "reconciliation_exceptions_run_id_position_key" ON "reconciliation_exceptions"("run_id", "position");

-- AddForeignKey
ALTER TABLE "reconciliation_exceptions" ADD CONSTRAINT "reconciliation_exceptions_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "reconciliation_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
