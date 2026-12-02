-- Tracewise schema (PostgreSQL)
CREATE TABLE nav_tab (
  id          serial PRIMARY KEY,
  slug        text UNIQUE NOT NULL,
  label       text NOT NULL,
  kind        text NOT NULL CHECK (kind IN ('notes','solutions','custom')),
  sort_order  int  NOT NULL DEFAULT 0,
  is_active   boolean NOT NULL DEFAULT true
);

CREATE TABLE nav_subpage (
  id          serial PRIMARY KEY,
  tab_id      int NOT NULL REFERENCES nav_tab(id) ON DELETE CASCADE,
  slug        text NOT NULL,
  label       text NOT NULL,
  sort_order  int  NOT NULL DEFAULT 0,
  UNIQUE (tab_id, slug)
);

CREATE TABLE note (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id   uuid REFERENCES note(id) ON DELETE CASCADE,
  title       text NOT NULL,
  is_folder   boolean NOT NULL DEFAULT false,
  body_md     text NOT NULL DEFAULT '',
  sort_order  int  NOT NULL DEFAULT 0,
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE solution (
  id          text PRIMARY KEY,             -- readable slug, e.g. 'evt-crash'
  subpage_id  int  NOT NULL REFERENCES nav_subpage(id) ON DELETE RESTRICT,
  title       text NOT NULL,
  summary     text NOT NULL DEFAULT '',
  tags        text[] NOT NULL DEFAULT '{}',
  sort_order  int  NOT NULL DEFAULT 0,
  updated_at  timestamptz NOT NULL DEFAULT now()
);
-- subpage_id must point at a sub-page of a tab with kind = 'solutions';
-- the app enforces this (a plain FK cannot).

CREATE TABLE solution_step (
  solution_id text NOT NULL REFERENCES solution(id) ON DELETE CASCADE,
  position    int  NOT NULL,                -- 1-based step order
  title       text NOT NULL,
  detail      text NOT NULL DEFAULT '',
  code        text,                         -- NULL when the step has no snippet
  lang        text,                         -- 'cmd', 'powershell', 'python'
  PRIMARY KEY (solution_id, position),
  CHECK (code IS NOT NULL OR lang IS NULL)
);

CREATE INDEX solution_subpage_idx ON solution (subpage_id, sort_order);
CREATE INDEX solution_tags_idx    ON solution USING gin (tags);

-- Nav query used to build the top nav
SELECT t.id, t.slug, t.label, t.kind,
       COALESCE(json_agg(s ORDER BY s.sort_order) FILTER (WHERE s.id IS NOT NULL), '[]') AS subpages
FROM nav_tab t
LEFT JOIN nav_subpage s ON s.tab_id = t.id
WHERE t.is_active
GROUP BY t.id
ORDER BY t.sort_order;

-- Solutions query used to build the Solutions tab
SELECT s.*, sp.slug AS category,
       COALESCE(json_agg(st ORDER BY st.position)
                FILTER (WHERE st.solution_id IS NOT NULL), '[]') AS steps
FROM solution s
JOIN nav_subpage sp ON sp.id = s.subpage_id
LEFT JOIN solution_step st ON st.solution_id = s.id
GROUP BY s.id, sp.slug, sp.sort_order
ORDER BY sp.sort_order, s.sort_order;
