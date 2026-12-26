-- "listed" = visible in the app (Discover, search, show pages). "tracked" stays "refreshed every night".
-- Ended shows can be listed without being refreshed: their schedule no longer changes.
ALTER TABLE shows ADD COLUMN listed boolean NOT NULL DEFAULT false;
UPDATE shows SET listed = true WHERE tracked;
CREATE INDEX shows_listed_weight_idx ON shows (weight DESC NULLS LAST) WHERE listed;
CREATE INDEX shows_listed_recent_idx ON shows (recent_at DESC NULLS LAST) WHERE listed;
