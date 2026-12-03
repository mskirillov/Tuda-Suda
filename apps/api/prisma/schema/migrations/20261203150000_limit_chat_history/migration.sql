WITH ranked_conversations AS (
  SELECT "id", ROW_NUMBER() OVER (
    PARTITION BY "userId" ORDER BY "updatedAt" DESC, "id" DESC
  ) AS history_position
  FROM "Conversation"
  WHERE "userId" IS NOT NULL
)
DELETE FROM "Conversation" AS conversation
USING ranked_conversations
WHERE conversation."id" = ranked_conversations."id"
  AND ranked_conversations.history_position > 30;
