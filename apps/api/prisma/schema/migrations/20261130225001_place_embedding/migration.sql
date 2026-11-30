BEGIN;

-- AlterTable
ALTER TABLE "Place" ADD COLUMN "embedding" vector(1536);

-- CreateIndex
CREATE INDEX "Place_embedding_idx" ON "Place" USING hnsw ("embedding" vector_cosine_ops);

COMMIT;
