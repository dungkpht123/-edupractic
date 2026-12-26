-- One reminder per person, item and moment. A moved start or a new deadline can remind again.

CREATE TABLE "reminder_sends" (
    "user_id" UUID NOT NULL,
    "kind" VARCHAR(40) NOT NULL,
    "entity_id" UUID NOT NULL,
    "stamp" VARCHAR(40) NOT NULL,
    "sent_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reminder_sends_pkey" PRIMARY KEY ("user_id","kind","entity_id","stamp")
);

CREATE INDEX "reminder_sends_entity_id_idx" ON "reminder_sends"("entity_id");

ALTER TABLE "reminder_sends" ADD CONSTRAINT "reminder_sends_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
