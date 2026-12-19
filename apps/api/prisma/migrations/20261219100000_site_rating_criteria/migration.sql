-- A website rating now scores each criterion. Older ratings keep their single star on every criterion.

CREATE TABLE "site_rating_scores" (
    "rating_id" UUID NOT NULL,
    "criterion" VARCHAR(20) NOT NULL,
    "stars" SMALLINT NOT NULL,

    CONSTRAINT "site_rating_scores_pkey" PRIMARY KEY ("rating_id","criterion")
);

ALTER TABLE "site_rating_scores" ADD CONSTRAINT "site_rating_scores_rating_id_fkey" FOREIGN KEY ("rating_id") REFERENCES "site_ratings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "site_rating_scores" ADD CONSTRAINT "site_rating_scores_stars" CHECK ("stars" BETWEEN 1 AND 5);

ALTER TABLE "site_rating_scores" ADD CONSTRAINT "site_rating_scores_criterion" CHECK ("criterion" IN ('INTERFACE', 'EASE', 'SPEED', 'CONTENT', 'SUPPORT'));

INSERT INTO "site_rating_scores" ("rating_id", "criterion", "stars")
SELECT rating.id, criterion.name, rating.stars
FROM "site_ratings" AS rating
CROSS JOIN (VALUES ('INTERFACE'), ('EASE'), ('SPEED'), ('CONTENT'), ('SUPPORT')) AS criterion(name);
