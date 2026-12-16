-- A new role cannot be inserted in the same transaction that adds it, so this migration only adds the value and the table.
ALTER TYPE "role" ADD VALUE 'SUPER_ADMIN';

CREATE TABLE "role_permissions" (
    "role" "role" NOT NULL,
    "code" VARCHAR(60) NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role", "code")
);
