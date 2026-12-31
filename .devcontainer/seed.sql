-- SPDX-FileCopyrightText: 2026 KATO Hayate <dev@hayatek.jp>
-- 開発用のサンプルデータ。.devcontainer/seed.sh が 1 つのトランザクションで実行する。
-- 実行するたびに、サンプルデータ (スラッグが sample- で始まる記事とタグ、【サンプル】で始まる実績と Q&A の分類、
-- @seed.example.com からの問い合わせ、下の画像) を削除して作り直す。ほかのデータは変更しない。
-- 会員 ID・役職・所属は .devcontainer/cut-auth.sh の開発用の会員に合わせる。

DELETE FROM achievements WHERE title LIKE '【サンプル】%';
DELETE FROM posts WHERE slug LIKE 'sample-%';
DELETE FROM tags WHERE slug LIKE 'sample-%';
DELETE FROM faqs WHERE category_id IN (SELECT id FROM faq_categories WHERE title LIKE '【サンプル】%');
DELETE FROM faq_categories WHERE title LIKE '【サンプル】%';
DELETE FROM contacts WHERE email LIKE '%@seed.example.com';
DELETE FROM images WHERE id::text LIKE '5eed0000-%';

-- ---------------------------------------------------------------- 会員
-- CU_ID だけが一致する対応付け前のユーザーは、ログイン時の同期と同じように対応付ける
UPDATE users SET member_id = m.n::text
FROM generate_series(1, 14) AS m (n)
WHERE users.member_id IS NULL AND users.cu_id = 'T' || (999900 + m.n)
  AND NOT EXISTS (SELECT FROM users AS u WHERE u.member_id = m.n::text);

INSERT INTO users (member_id, cu_id, name, email, membership_status)
SELECT m.id, 'T' || (999900 + m.id::int), m.name, 'member' || m.id || '@example.com', m.status
FROM (VALUES
  ('1', '開発 一郎', 'active'), ('2', '開発 二郎', 'active'), ('3', '開発 三郎', 'active'),
  ('4', '開発 四郎', 'active'), ('5', '開発 五郎', 'active'), ('6', '開発 六郎', 'active'),
  ('7', '開発 七郎', 'active'), ('8', '開発 八郎', 'active'), ('9', '開発 九郎', 'active'),
  ('10', '開発 十郎', 'active'), ('11', '開発 一般', 'active'), ('12', '開発 休眠', 'inactive'),
  ('13', '開発 制限', 'restricted'), ('14', '開発 退会', 'withdrawn')
) AS m (id, name, status)
ON CONFLICT DO NOTHING;

UPDATE users SET
  display_name = COALESCE(users.display_name, p.display_name),
  bio = COALESCE(users.bio, p.bio)
FROM (VALUES
  ('1', 'いちろう', '会長です。**Web 開発**が好きです。'),
  ('3', 'さぶろう', E'システム開発課の所属です。\n\n- TypeScript\n- Rust\n\n[サークルのサイト](https://example.com)'),
  ('14', '卒業した人', '退会した会員の記事は残ります。')
) AS p (member_id, display_name, bio)
WHERE users.member_id = p.member_id;

-- ---------------------------------------------------------------- 補助の関数
CREATE FUNCTION pg_temp.member(text) RETURNS integer LANGUAGE sql AS
  'SELECT id FROM users WHERE member_id = $1';

-- 記事と最初の版を作る。published が NULL なら下書き (年度は未定)
CREATE FUNCTION pg_temp.post(
  slug text, author text, title text, body text, published timestamptz DEFAULT NULL, tag_slugs text[] DEFAULT '{}'
) RETURNS integer LANGUAGE plpgsql AS $$
DECLARE new_id integer;
BEGIN
  INSERT INTO posts (author_id, slug, year, created_at)
  VALUES (
    pg_temp.member(author), slug,
    -- 年度 (4 月始まり)。posts の制約で 2025 年度以降
    CASE WHEN published IS NOT NULL THEN
      greatest(2025, extract(year FROM published AT TIME ZONE 'Asia/Tokyo' - interval '3 months')::int)
    END,
    COALESCE(published, now()) - interval '2 days'
  )
  RETURNING id INTO new_id;
  INSERT INTO post_contents (post_id, title, description, content, published_at, created_at, updated_at)
  VALUES (new_id, title, title || 'の概要です。', body, published,
    COALESCE(published, now()) - interval '2 days', COALESCE(published, now() - interval '1 day'));
  INSERT INTO post_tags (post_id, tag_id) SELECT new_id, t.id FROM tags AS t WHERE t.slug = ANY (tag_slugs);
  RETURN new_id;
END $$;

-- 記事の最新の版のレビューを依頼する
CREATE FUNCTION pg_temp.review(
  post integer, stage text, status text DEFAULT 'pending', route text DEFAULT 'ordinary'
) RETURNS integer LANGUAGE sql AS $$
  INSERT INTO post_review_requests
    (post_id, post_identifier, requested_by, route, division_dn, division_name, stage, status, created_at)
  SELECT p.id, (SELECT max(identifier) FROM post_contents WHERE post_id = p.id), p.author_id, route,
    CASE WHEN route = 'ordinary' THEN 'ou=system-development-div,ou=development-bur,ou=organization' END,
    CASE WHEN route = 'ordinary' THEN 'システム開発課' END,
    stage, status, now() - interval '5 hours'
  FROM posts AS p WHERE p.id = post
  RETURNING id
$$;

CREATE FUNCTION pg_temp.act(
  request integer, member text, action text, stage text, comment text DEFAULT NULL
) RETURNS void LANGUAGE sql AS $$
  INSERT INTO post_review_actions (request_id, user_id, user_name, action, stage, comment)
  SELECT request, id, name, action, stage, comment FROM users WHERE member_id = member
$$;

-- ---------------------------------------------------------------- タグ
INSERT INTO tags (name, slug) VALUES
  ('サンプル:Web', 'sample-web'), ('サンプル:イベント', 'sample-event'),
  ('サンプル:競技プログラミング', 'sample-competitive'), ('サンプル:未使用', 'sample-unused');

-- ---------------------------------------------------------------- 画像
INSERT INTO images (id, file_name, mime_type, size, width, height, data, uploaded_by) VALUES
  ('5eed0000-0000-4000-8000-000000000001', 'sample-blue.png', 'image/png', 3397, 640, 360, decode('iVBORw0KGgoAAAANSUhEUgAAAoAAAAFoCAIAAABIUN0GAAANDElEQVR42u3VQQ0AIAwEQZSgBSmY440/Xnjo40LCJHUwvWyb63x1feyvji9fvnz5vnkNsAHz5cuXL18BBmzAfPny5SvAgA2YL1++fPkKMGAD5suXL18BBmzAfPny5ctXgAEbMF++fPkKMGAD5suXL1++AmzAfPny5ctXgAEbMF++fPnyFWAD5suXL1++AgzYgPny5ctXgAEbMF++fPnyFWDABsyXL1++AgzYgPny5cuXrwADNmC+fPnyFWDABsyXL1++fAXYgPny5cuXrwADNmC+fPny5SvABsyXL1++fAUYsAHz5cuXrwADNmC+fPny5SvAgA2YL1++fAUYsAHz5cuXL18BBmzAfPny5SvAgA2YL1++fPkKMGAD5suXL18BBmzAfPny5ctXgA2YL1++fPkKMGAD5suXL18BBmzAfPny5ctXgAEbMF++fPkKMGAD5suXL1++AgzYgPny5ctXgAEbMF++fPnyFWDABsyXL1++AgzYgPny5cuXrwAbMF++fPnyFWDABsyXL1++AgzYgPny5cuXrwADNmC+fPnyFWDABsyXL1++fAUYsAHz5cuXrwADNmC+fPny5SvAgA2YL1++fAUYsAHz5cuXL18BNmC+fPny5SvAgA2YL1++fAUYsAHz5cuXL18BBmzAfPny5SvAgA2YL1++fPkKMGAD5suXL18BBmzAfPny5ctXgAEbMF++fPkKMGAD5suXL1++AmzAfPny5ctXgAEbMF++fPkKMGAD5suXL1++AgzYgPny5ctXgAEbMF++fPnyFWDABsyXL1++AgzYgPny5cuXrwADNmC+fPnyFWDABsyXL1++fAXYgPny5cuXrwADNmC+fPnyFWDABsyXL1++fAUYsAHz5cuXrwADNmC+fPny5SvAgA2YL1++fAUYsAHz5cuXL18BBmzAfPny5SvAgA2YL1++fPkKsAHz5cuXL18BBmzAfPny5SvAgA2YL1++fPkKMGAD5suXL18BBmzAfPny5ctXgAEbMF++fPkKMGAD5suXL1++xQB7aA/Nly9fvnzzJ8AGzJcvX758BRiwAfPly5evAAM2YL58+fLlK8CADZgvX758BRiwAfPly5cvXwEGbMB8+fLlK8CADZgvX758+QqwAfPly5cvXwEGbMB8+fLly1eADZgvX758+QowYAPmy5cvXwEGbMB8+fLly1eAARswX758+QowYAPmy5cvX74CDNiA+fLly1eAARswX758+fIVYAPmy5cvX74CDNiA+fLly5evABswX758+fIVYMAGzJcvX74CDNiA+fLly5evAAM2YL58+fIVYMAGzJcvX758BRiwAfPly5evAAM2YL58+fLlK8CADZgvX758BRiwAfPly5cvXwE2YL58+fLlK8CADZgvX758BRiwAfPly5cvXwEGbMB8+fLlK8CADZgvX758+QowYAPmy5cvXwEGbMB8+fLly1eAARswX758+QowYAPmy5cvX74CbMB8+fLly1eAARswX758+QowYAPmy5cvX74CDNiA+fLly1eAARswX758+fIVYMAGzJcvX74CDNiA+fLly5evAAM2YL58+fIVYMAGzJcvX758BdiA+fLly5evAAM2YL58+fIVYMAGzJcvX758BRiwAfPly5evAAM2YL58+fLlK8CADZgvX758BRiwAfPly5cvXwEGbMB8+fLlK8CADZgvX758+QqwAfPly5cvXwEGbMB8+fLlK8CADZgvX758+QowYAPmy5cvXwEGbMB8+fLly1eAARswX758+QowYAPmy5cvX74CDNiA+fLly1eAARswX758+fIVYAPmy5cvX74CDNiA+fLly1eAARswX758+fIVYMAGzJcvX74CDNiA+fLly5evAAM2YL58+fIVYMAGzJcvX758BRiwAfPly5evAAM2YL58+fLlK8AGzJcvX758BRiwAfPly5evAAM2YL58+fLlK8CADZgvX758BRiwAfPly5cvXwEGbMB8+fLlK8CADZgvX758+VYD7KE9NF++fPnyzZ8AGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwAbMly9fvnwFGLAB8+XLly9fATZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ANmC9fvnz5CjBgA+bLly9fvgJswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwF2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CrAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uVbDbCH9tB8+fLlyzd/AmzAfPny5ctXgAEbMF++fPkKMGAD5suXL1++AgzYgPny5ctXgAEbMF++fPnyFWDABsyXL1++AgzYgPny5cuXrwAbMF++fPnyFWDABsyXL1++fAXYgPny5cuXrwADNmC+fPnyFWDABsyXL1++fAUYsAHz5cuXrwADNmC+fPny5SvAgA2YL1++fAUYsAHz5cuXL18BNmC+fPny5SvAgA2YL1++fPkKsAHz5cuXL18BBmzAfPny5SvAgA2YL1++fPkKMGAD5suXL18BBmzAfPny5ctXgAEbMF++fPkKMGAD5suXL1++AgzYgPny5ctXgAEbMF++fPnyFWAD5suXL1++AgzYgPny5ctXgAEbMF++fPnyFWDABsyXL1++AgzYgPny5cuXrwADNmC+fPnyFWDABsyXL1++fAUYsAHz5cuXrwADNmC+fPny5SvABsyXL1++fAUYsAHz5cuXrwADNmC+fPny5SvAgA2YL1++fAUYsAHz5cuXL18BBmzAfPny5SvAgA2YL1++fPkKMGAD5suXL18BBmzAfPny5ctXgA2YL1++fPkKMGAD5suXL18BBmzAfPny5ctXgAEbMF++fPkKMGAD5suXL1++AgzYgPny5ctXgAEbMF++fPnyFWDABsyXL1++AgzYgPny5cuXrwAbMF++fPnyFWDABsyXL1++AgzYgPny5cuXrwADNmC+fPnyFWDABsyXL1++fAUYsAHz5cuXrwADNmC+fPny5SvAgA2YL1++fAUYsAHz5cuXL18BNmC+fPny5SvAgA2YL1++fAUYsAHz5cuXL18BBmzAfPny5SvAgA2YL1++fPkKMGAD5suXL18BBmzAfPny5ctXgAEbMF++fPkKMGAD5suXL1++AmzAfPny5ctXgAEbMF++fPkKMGAD5suXL1++AgzYgPny5ctXgAEbMF++fPnyFWDABsyXL1++AgzYgPny5cuXbzXAHtpD8+XLly/f/AmwAfPly5cvXwEGbMB8+fLlK8CADZgvX758+QowYAPmy5cvXwEGbMB8+fLly1eAARswX758+QowYAPmy5cvX74CbMB8+fLly1eAARswX758+fIVYAPmy5cvX74CDNiA+fLly1eAARswX758+fIVYMAGzJcvX74CDNiA+fLly5evAAM2YL58+fIVYMAGzJcvX758BdiA+fLly5evAAM2YL58+fLlK8AGzJcvX758BRiwAfPly5evAAM2YL58+fLlK8CADZgvX758BRiwAfPly5cvXwEGbMB8+fLlK8CADZgvX758+QowYAPmy5cvXwEGbMB8+fLly1eADZgvX758+QowYAPmy5cvXwEGbMB8+fLly1eAARswX758+QowYAPmy5cvX74CDNiA+fLly1eAARswX758+fIVYMAGzJcvX74CDNiA+fLly5evABswX758+fIVYMAGzJcvX74CDNiA+fLly5dv4C7iXWhWLB5nNQAAAABJRU5ErkJggg==', 'base64'), pg_temp.member('3')),
  ('5eed0000-0000-4000-8000-000000000002', 'sample-green.png', 'image/png', 4497, 640, 480, decode('iVBORw0KGgoAAAANSUhEUgAAAoAAAAHgCAIAAAC6s0uzAAARWElEQVR42u3VMQ3AMBAEQRfhaBauwyyQTMMcrjhF8kjPYP60Y+3vqnveedXx5cuXL99/3gBswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AGzBfvnz58hVgwAbMly9fvnwF2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fATZgvnz58uUrwIANmC9fvnz5CrAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fATZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgJswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl28YYA/tofny5cuXb/8E2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fATZgvnz58uUrwIANmC9fvnz5CrAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgJswHz58uXLV4ABGzBfvnz58hVgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fATZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgJswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwF2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly/fNMAe2kPz5cuXL9/+CbAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgJswHz58uXLV4ABGzBfvnz58hVgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwF2ID58uXLl68AAzZgvnz58uUrwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fATZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgJswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwF2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CrAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvmmAPbSH5suXL1++/RNgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwF2ID58uXLl68AAzZgvnz58uUrwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CrAB8+XLly9fAQZswHz58uXLV4ANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fATZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgJswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwF2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CrAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnzTAHtoD82XL1++fPsnwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CrAB8+XLly9fAQZswHz58uXLV4ANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgA+bLly9fvgIM2ID58uXLl68AGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fATZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgJswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwF2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CrAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5pgH20B6aL1++fPn2T4ANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgA+bLly9fvgIM2ID58uXLl68AGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwAbMly9fvnwFGLAB8+XLly9fATZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgJswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwF2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CrAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58hVgwAbMly9fvgIM2ID58uXLl68AAzZgvnz58hVgwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwAbMly9fvnwFGLAB8+XLl68AAzZgvnz58uUrwIANmC9fvnwFGLAB8+XLly9fAQZswHz58uUrwIANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ANmC9fvnz5CjBgA+bLly9fAQZswHz58uXLV4ABGzBfvnz5CjBgA+bLly9fvgIM2ID58uXLV4ABGzBfvnz58g3vAIKEDPZ0gjd2AAAAAElFTkSuQmCC', 'base64'), pg_temp.member('3')),
  ('5eed0000-0000-4000-8000-000000000003', 'sample-unused.png', 'image/png', 3490, 480, 480, decode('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sAHz5SvQgA2YL1++Ag3YgPny5SvQBsyXL1+BBmzAfPnyFWjABsyXr0ADNmC+fPkKNGAD5stXoAEbMF++fAUasAHz5ctXoA2YL1++Ag3YgPny5SvQgA2YL1+BBmzAfPnyFWjABsyXL1+BNmC+fPkKNGAD5suXr0ADNmC+fAUasAHz5ctXoAEbMF++Ag3YgPny5SvQgA2YL1++Ag3YgPnyFWjABsyXL1+BBmzAfPkKNGAD5suXr0ADNmC+fPkKtAHz5ctXoAEbMF++fLNAe2gPzZcv384TaAPmy5evQAM2YL58+Qo0YAPmy1egARswX758BRqwAfPlK9CADZgvX74CDdiA+fLlK9AGzJcvX4EGbMB8+fIVaMAGzJevQAM2YL58+Qo0YAPmy5evQBswX758BRqwAfPly1egARswX74CDdiA+fLlK9CADZgvX4EGbMB8+fIVaMAGzJcvX4E2YL58+Qo0YAPmy5evQAM2YL58BRqwAfPly1egARswX758BdqA+fLlK9CADZgvX74CDdiA+fIVaMAGzJcvX4EGbMB8+Qo0YAPmy5evQAM2YL58+Qo0YAPmy1egARswX758BRqwAfPlK9CADZgvX74CDdiA+fLlK9AGzJcvX4EGbMB8+fIVaMAGzJevQAM2YL58+Qo0YAPmy1egARswX758BRqwAfPly1egARswX74CDdiA+fLlK9CADZgvX4EGbMB8+fIVaMAGzJcvX4E2YL58+Qo0YAPmy5evQAM2YL58BRqwAfPly1egARswX758BdqA+fLlK9CADZgvX74CDdiA+fIVaMAGzJcvX4EGbMB8+Qo0YAPmy5evQAM2YL58+Qq0AfPly1egARswX758BRqwAfPlK9CADZgvX74CDdiA+fLlK9AGzJcvX4EGbMB8+fIVaMAGzJevQAM2YL58+Qo0YAPmy1egARswX758BRqwAfPly1egARswX74CDdiA+fLlK9CADZgvX4EGbMB8+fIVaMAGzJcvX4E2YL58+Qo0YAPmy5dvdAfLz8c8TYzsQwAAAABJRU5ErkJggg==', 'base64'), pg_temp.member('3'));

-- ---------------------------------------------------------------- 公開済みの記事
-- 一覧と年度の絞り込み用
SELECT pg_temp.post(
  'sample-weekly-' || n, (ARRAY['1', '2', '3', '8', '11', '14'])[1 + n % 6], '活動報告 第' || n || '回',
  E'## 今週の活動\n\n' || n || '回目の活動報告です。',
  now() - n * interval '5 weeks',
  CASE WHEN n % 2 = 0 THEN ARRAY['sample-event'] ELSE ARRAY['sample-web', 'sample-competitive'] END
)
FROM generate_series(1, 14) AS n;

-- Markdown の表示確認
SELECT pg_temp.post('sample-markdown', '3', 'Markdown の書き方',
$md$## 見出し

**太字**、*斜体*、~~打ち消し~~、`code`、[リンク](https://example.com)

![青い市松模様](/images/5eed0000-0000-4000-8000-000000000001)

### 箇条書き

1. 番号付き
2. リスト
    - 入れ子

> 引用

| 言語 | 用途 |
| ---- | ---- |
| TypeScript | Web |

```ts
const greet = (name: string): string => `Hello, ${name}`;
```
$md$, now() - interval '3 days', ARRAY['sample-web']);

-- 更新を重ねた記事 (公開の版が 3 つ、うち 1 つは非公開)
DO $$
DECLARE p integer;
BEGIN
  p := pg_temp.post('sample-updated', '3', '更新履歴のある記事', E'最初の内容です。\n\n変わらない行です。',
    now() - interval '60 days', ARRAY['sample-web']);
  INSERT INTO post_contents (post_id, title, content, is_private, published_at) VALUES
    (p, '更新履歴のある記事', E'誤って公開した内容です (非公開の版)。', true, now() - interval '30 days'),
    (p, '更新履歴のある記事 (改訂版)', E'書き直した内容です。\n\n変わらない行です。\n\n追記した行です。', false, now() - interval '10 days');

  -- 公開済みの記事に、未公開の変更がある (審査中)
  p := pg_temp.post('sample-update-review', '3', '更新をレビュー中の記事', '公開中の内容です。', now() - interval '20 days');
  INSERT INTO post_contents (post_id, title, content) VALUES (p, '更新をレビュー中の記事', '更新後の内容です。');
  PERFORM pg_temp.review(p, 'division');

  p := pg_temp.post('sample-private', '3', '非公開にした記事', '公開ページには表示されません。', now() - interval '15 days');
  UPDATE posts SET is_private = true WHERE id = p;
END $$;

-- ---------------------------------------------------------------- 下書きとレビュー
DO $$
DECLARE p integer; r integer;
BEGIN
  PERFORM pg_temp.post('sample-draft', '3', '下書き: まだ依頼していない', '限定共有リンクを発行済みの下書きです。');
  PERFORM pg_temp.post('sample-draft-general', '11', '下書き: 一般会員の記事', '役職も所属もない会員の下書きです。');

  p := pg_temp.post('sample-review-division', '3', 'レビュー: 課長の承認待ち', '課長 (会員 2) が承認します。');
  r := pg_temp.review(p, 'division');
  PERFORM pg_temp.act(r, '10', 'commented', 'division', 'コメントは承認に影響しません。');

  p := pg_temp.post('sample-review-deputy', '2', 'レビュー: 課長本人の記事', '代理の副課長 (会員 7) が承認します。');
  PERFORM pg_temp.review(p, 'division');

  p := pg_temp.post('sample-review-executive', '3', 'レビュー: 局長・執行委員の承認待ち', '会員 1・4・5・6・10 が承認できます。');
  r := pg_temp.review(p, 'executive');
  PERFORM pg_temp.act(r, '2', 'approved', 'division');

  p := pg_temp.post('sample-review-site', '3', 'レビュー: サイト運用部署の承認待ち', '班の会員 (会員 8) が承認します。');
  r := pg_temp.review(p, 'site');
  PERFORM pg_temp.act(r, '2', 'approved', 'division');
  PERFORM pg_temp.act(r, '6', 'approved', 'executive', '問題ありません。');

  p := pg_temp.post('sample-review-site-fallback', '8', 'レビュー: サイト運用部署の会員の記事', '執筆者しかいないので、総務局長 (会員 10) が承認します。');
  r := pg_temp.review(p, 'site');
  PERFORM pg_temp.act(r, '2', 'approved', 'division');
  PERFORM pg_temp.act(r, '6', 'approved', 'executive');

  p := pg_temp.post('sample-review-governance', '5', 'レビュー: 組織運営の記事', '会長 (会員 1) か運営監査 (会員 9) が承認します。');
  PERFORM pg_temp.review(p, 'governance', 'pending', 'organizational');

  p := pg_temp.post('sample-review-governance-site', '4', 'レビュー: 組織運営の記事 (サイト運用)', '会員 8 が承認します。');
  r := pg_temp.review(p, 'site', 'pending', 'organizational');
  PERFORM pg_temp.act(r, '9', 'approved', 'governance');

  FOR p, r IN
    SELECT v.post, pg_temp.review(v.post, 'site', 'approved') FROM (VALUES
      (pg_temp.post('sample-approved', '3', '承認済み: 公開できる記事', '公開や公開予約を試せます。')),
      (pg_temp.post('sample-scheduled', '3', '承認済み: 公開予約した記事', '3 日後に公開されます。'))
    ) AS v (post)
  LOOP
    PERFORM pg_temp.act(r, '2', 'approved', 'division');
    PERFORM pg_temp.act(r, '6', 'approved', 'executive');
    PERFORM pg_temp.act(r, '8', 'approved', 'site');
  END LOOP;
  UPDATE post_contents SET scheduled_publish_at = date_trunc('minute', now()) + interval '3 days'
  WHERE post_id = (SELECT id FROM posts WHERE slug = 'sample-scheduled');

  p := pg_temp.post('sample-rejected', '3', '差し戻された記事', '直して依頼し直せます。');
  r := pg_temp.review(p, 'executive', 'rejected');
  PERFORM pg_temp.act(r, '2', 'approved', 'division');
  PERFORM pg_temp.act(r, '6', 'rejected', 'executive', '2 段落目の説明を具体的にしてください。');

  p := pg_temp.post('sample-withdrawn', '3', '依頼を取り下げた記事', 'もう一度依頼できます。');
  PERFORM pg_temp.review(p, 'division', 'withdrawn');

  p := pg_temp.post('sample-invalidated', '3', '依頼後に変更した記事', '承認が無効になったので、依頼し直します。');
  r := pg_temp.review(p, 'executive', 'invalidated');
  PERFORM pg_temp.act(r, '2', 'approved', 'division');
END $$;

-- 限定共有リンク (有効なものと、期限切れのもの)
INSERT INTO post_share_links (post_id, post_identifier, token, expires_at)
SELECT p.id, c.identifier, l.token::uuid, now() + l.lifetime
FROM (VALUES
  ('sample-draft', '5eed0000-0000-4000-8000-0000000000a1', interval '30 days'),
  ('sample-draft-general', '5eed0000-0000-4000-8000-0000000000a2', interval '-1 day')
) AS l (slug, token, lifetime)
INNER JOIN posts AS p ON p.slug = l.slug
INNER JOIN post_contents AS c ON c.post_id = p.id;

-- ---------------------------------------------------------------- 評価とコメント
INSERT INTO post_ratings (post_id, visitor_id, is_positive)
SELECT p.id, gen_random_uuid(), n % 4 <> 0
FROM posts AS p, generate_series(1, 9) AS n WHERE p.slug = 'sample-markdown';

DO $$
DECLARE p integer := (SELECT id FROM posts WHERE slug = 'sample-markdown'); root integer; reply integer;
BEGIN
  INSERT INTO post_comments (post_id, author_name, author_email, visitor_id, content, created_at)
  VALUES (p, '閲覧者A', 'a@seed.example.com', gen_random_uuid(), 'とても参考になりました。', now() - interval '2 days')
  RETURNING id INTO root;
  INSERT INTO post_comments (post_id, thread_id, parent_id, author_id, content, created_at)
  VALUES (p, root, root, pg_temp.member('3'), '読んでいただきありがとうございます。', now() - interval '1 day')
  RETURNING id INTO reply;
  INSERT INTO post_comments (post_id, thread_id, parent_id, author_email, visitor_id, content)
  VALUES (p, root, reply, 'b@seed.example.com', gen_random_uuid(), '名前を入力しない返信です。');
  -- 返信先が削除された返信と、非表示のコメント
  INSERT INTO post_comments (post_id, thread_id, author_name, author_email, visitor_id, content)
  VALUES (p, root, '閲覧者C', 'c@seed.example.com', gen_random_uuid(), '返信先が削除された返信です。');
  INSERT INTO post_comments (post_id, author_name, author_email, visitor_id, content, is_hidden)
  VALUES (p, '迷惑な投稿', 'spam@seed.example.com', gen_random_uuid(), '管理者が非表示にしたコメントです。', true);
END $$;

-- ---------------------------------------------------------------- 活動実績
INSERT INTO achievements (title, description, post_id, date) VALUES
  ('【サンプル】ハッカソン入賞', '学内ハッカソンで入賞しました。', NULL, current_date - 40),
  ('【サンプル】勉強会の開催', NULL, (SELECT id FROM posts WHERE slug = 'sample-markdown'), current_date - 3),
  ('【サンプル】コンテスト参加', '関連する記事と説明の両方がある実績です。',
    (SELECT id FROM posts WHERE slug = 'sample-weekly-1'), current_date - 400);

-- ---------------------------------------------------------------- Q&A
WITH category AS (
  INSERT INTO faq_categories (title, sort_order) VALUES ('【サンプル】開発用', 100) RETURNING id
)
INSERT INTO faqs (category_id, question, answer, sort_order, is_private)
SELECT category.id, f.question, f.answer, f.sort_order, f.is_private
FROM category, (VALUES
  ('公開している質問ですか？', E'はい。**Markdown** で書けます。\n\n- 箇条書き\n- [リンク](https://example.com)', 1, false),
  ('非公開の質問ですか？', '公開ページには表示されません。', 2, true)
) AS f (question, answer, sort_order, is_private);

-- ---------------------------------------------------------------- お問い合わせ
DO $$
DECLARE c integer;
BEGIN
  INSERT INTO contacts (name, email, subject, content, created_at)
  VALUES ('見学 希望', 'visitor@seed.example.com', '見学について', E'見学はできますか？\nよろしくお願いします。', now() - interval '3 hours');

  INSERT INTO contacts (name, email, subject, content, assigned_to, created_at)
  VALUES ('入部 検討', 'joining@seed.example.com', '入部の相談', '初心者でも入れますか？', pg_temp.member('8'), now() - interval '4 days')
  RETURNING id INTO c;
  INSERT INTO contact_replies (contact_id, author_id, subject, content, created_at)
  VALUES (c, pg_temp.member('8'), 'Re: 入部の相談', '初心者も歓迎しています。', now() - interval '3 days');
  INSERT INTO contact_replies
    (contact_id, is_from_inquirer, message_id, from_address, attachment_names, subject, content, created_at)
  VALUES (c, true, '<sample-1@seed.example.com>', 'joining@seed.example.com', ARRAY['時間割.pdf'],
    'Re: Re: 入部の相談', E'ありがとうございます。時間割を添付します。\n\n> 初心者も歓迎しています。', now() - interval '2 days');
  INSERT INTO contact_replies (contact_id, author_id, is_from_inquirer, subject, content, created_at)
  VALUES (c, pg_temp.member('8'), true, '追加の連絡', '手動で記録した返信です。', now() - interval '1 day');

  INSERT INTO contacts (name, email, subject, content, assigned_to, completed_at, created_at)
  VALUES ('取材 担当', 'press@seed.example.com', '取材のお願い', '活動を取材させてください。',
    pg_temp.member('1'), now() - interval '10 days', now() - interval '20 days')
  RETURNING id INTO c;
  INSERT INTO contact_replies (contact_id, author_id, subject, content, created_at)
  VALUES (c, pg_temp.member('1'), 'Re: 取材のお願い', 'お受けします。', now() - interval '19 days');
END $$;
