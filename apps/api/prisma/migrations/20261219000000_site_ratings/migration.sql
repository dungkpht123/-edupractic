-- Every signed-in role can rate the website. One row per account; a new submission replaces the old one.

CREATE TABLE "site_ratings" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role" "role" NOT NULL,
    "stars" SMALLINT NOT NULL,
    "comment" VARCHAR(1000),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "site_ratings_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "site_ratings_user_id_key" ON "site_ratings"("user_id");

ALTER TABLE "site_ratings" ADD CONSTRAINT "site_ratings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "site_ratings" ADD CONSTRAINT "site_ratings_stars" CHECK ("stars" BETWEEN 1 AND 5);

-- An empty table means the built-in defaults, so only an edited or seeded matrix needs the new permissions.
INSERT INTO "role_permissions" ("role", "code")
SELECT role, 'site.rate'
FROM (VALUES
  ('ADMIN'::"role"),
  ('MANAGER'::"role"),
  ('LEADER'::"role"),
  ('LECTURER'::"role"),
  ('MENTOR'::"role"),
  ('STUDENT'::"role")
) AS granted(role)
WHERE EXISTS (SELECT 1 FROM "role_permissions")
ON CONFLICT DO NOTHING;

INSERT INTO "role_permissions" ("role", "code")
SELECT 'ADMIN', 'site.ratings'
WHERE EXISTS (SELECT 1 FROM "role_permissions")
ON CONFLICT DO NOTHING;
