-- Cache of "where to watch" answers (TMDB watch providers, data from JustWatch), one row per show and country.
CREATE TABLE watch_cache (
  show_id     integer NOT NULL REFERENCES shows(id) ON DELETE CASCADE,
  region      text NOT NULL,
  data        jsonb NOT NULL,
  fetched_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (show_id, region)
);

CREATE INDEX devices_push_idx ON devices (id) WHERE push_token IS NOT NULL;
