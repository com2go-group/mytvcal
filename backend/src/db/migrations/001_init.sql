-- myTVcal initial schema.
-- Times are stored as UTC instants (timestamptz); each device keeps its own IANA time zone and the
-- API/app convert on the way out, so a show is shown at the right local time wherever the user is.

CREATE TABLE shows (
  id              integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tvmaze_id       integer NOT NULL UNIQUE,
  title           text NOT NULL,
  status          text,                         -- Running | Ended | To Be Determined | In Development
  genres          text[] NOT NULL DEFAULT '{}',
  country_code    text,                         -- ISO 3166-1 alpha-2 of the network, e.g. US
  country_name    text,
  timezone        text,                         -- IANA zone of the network, may be NULL for web channels
  network         text,
  language        text,
  premiered       date,
  recent_at       date,                         -- start of the latest started season (else premiere): powers "Recent"
  rating          numeric(3,1),
  weight          integer,                      -- TVmaze popularity weight 0-100: powers "Popular"
  imdb_id         text,
  image_url       text,
  summary         text,
  tracked         boolean NOT NULL DEFAULT false, -- true = refreshed every night (on epguides "current" or followed)
  tvmaze_updated  bigint,                       -- TVmaze "updated" epoch of the data we hold
  last_synced_at  timestamptz,                  -- show details refreshed
  episodes_synced_at timestamptz,               -- episode list refreshed (NULL = never, so it is picked up first)
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX shows_tracked_weight_idx ON shows (weight DESC NULLS LAST) WHERE tracked;
CREATE INDEX shows_tracked_recent_idx ON shows (recent_at DESC NULLS LAST) WHERE tracked;
CREATE INDEX shows_country_idx ON shows (country_code);
CREATE INDEX shows_genres_idx ON shows USING gin (genres);

CREATE TABLE episodes (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  show_id     integer NOT NULL REFERENCES shows(id) ON DELETE CASCADE,
  tvmaze_id   integer NOT NULL UNIQUE,
  season      integer NOT NULL,
  number      integer,                          -- NULL for specials
  title       text NOT NULL,
  type        text NOT NULL DEFAULT 'regular',
  airdate     date NOT NULL,                    -- date in the network's own zone
  airs_at     timestamptz,                      -- exact UTC instant, NULL when the air time is not known yet
  runtime     integer,                          -- minutes
  updated_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX episodes_show_airdate_idx ON episodes (show_id, airdate);
CREATE INDEX episodes_airdate_idx ON episodes (airdate);

-- Every time an upcoming episode moves, we keep a record. Push notifications for "moved" read from here.
CREATE TABLE schedule_changes (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  episode_id   integer NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
  old_airdate  date,
  new_airdate  date,
  old_airs_at  timestamptz,
  new_airs_at  timestamptz,
  detected_at  timestamptz NOT NULL DEFAULT now(),
  notified_at  timestamptz
);
CREATE INDEX schedule_changes_pending_idx ON schedule_changes (detected_at) WHERE notified_at IS NULL;

-- Shows named on epguides' "current" page, and how they map to TVmaze.
CREATE TABLE epguides_entries (
  slug            text PRIMARY KEY,
  title           text NOT NULL,
  tvmaze_id       integer REFERENCES shows(tvmaze_id) ON DELETE SET NULL,
  match_status    text NOT NULL DEFAULT 'pending' CHECK (match_status IN ('pending','matched','unmatched','manual')),
  match_checked_at timestamptz,
  on_current      boolean NOT NULL DEFAULT true,
  first_seen_at   timestamptz NOT NULL DEFAULT now(),
  last_seen_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX epguides_entries_match_idx ON epguides_entries (match_status);

-- Anonymous per-install accounts: no email or password needed to use the app.
CREATE TABLE devices (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash  text NOT NULL,                    -- sha256 of the secret half of the bearer token
  feed_token  text NOT NULL UNIQUE,             -- secret in the personal calendar (ICS) URL
  timezone    text NOT NULL DEFAULT 'UTC',
  platform    text NOT NULL DEFAULT 'ios' CHECK (platform IN ('ios','android','web')),
  push_token  text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE follows (
  device_id      uuid NOT NULL REFERENCES devices(id) ON DELETE CASCADE,
  show_id        integer NOT NULL REFERENCES shows(id) ON DELETE CASCADE,
  notify         text NOT NULL DEFAULT 'before' CHECK (notify IN ('before','after','both','off')),
  lead_minutes   integer NOT NULL DEFAULT 60 CHECK (lead_minutes BETWEEN 0 AND 1440),
  calendar       text NOT NULL DEFAULT 'none' CHECK (calendar IN ('none','next','all')),
  created_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (device_id, show_id)
);
CREATE INDEX follows_show_idx ON follows (show_id);

-- Visibility of the nightly jobs.
CREATE TABLE job_runs (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  job          text NOT NULL,
  started_at   timestamptz NOT NULL DEFAULT now(),
  finished_at  timestamptz,
  ok           boolean,
  stats        jsonb NOT NULL DEFAULT '{}',
  error        text
);
CREATE INDEX job_runs_job_started_idx ON job_runs (job, started_at DESC);
