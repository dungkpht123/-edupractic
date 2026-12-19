-- Eight criteria replace the first five. Older ratings keep their overall star on every new criterion.

ALTER TABLE "site_rating_scores" DROP CONSTRAINT "site_rating_scores_criterion";

DELETE FROM "site_rating_scores";

INSERT INTO "site_rating_scores" ("rating_id", "criterion", "stars")
SELECT rating.id, criterion.name, rating.stars
FROM "site_ratings" AS rating
CROSS JOIN (VALUES ('LOOK'), ('EASE'), ('FIT'), ('SPEED'), ('INFO'), ('TIME'), ('EFFECT'), ('REUSE')) AS criterion(name);

ALTER TABLE "site_rating_scores" ADD CONSTRAINT "site_rating_scores_criterion" CHECK ("criterion" IN ('LOOK', 'EASE', 'FIT', 'SPEED', 'INFO', 'TIME', 'EFFECT', 'REUSE'));
