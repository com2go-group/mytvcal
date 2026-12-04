-- Links an admin attaches to a show: official site, a licensed streaming page, etc.
CREATE TABLE show_links (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  show_id     integer NOT NULL REFERENCES shows(id) ON DELETE CASCADE,
  kind        text NOT NULL DEFAULT 'other' CHECK (kind IN ('official', 'watch', 'other')),
  label       text NOT NULL CHECK (length(label) BETWEEN 1 AND 60),
  url         text NOT NULL CHECK (url ~* '^https?://[^[:space:]]+$' AND length(url) <= 500),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (show_id, url)
);
CREATE INDEX show_links_show_idx ON show_links (show_id);
