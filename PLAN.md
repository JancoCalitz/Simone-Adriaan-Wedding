# Simone & Adriaan Wedding Memory Site: Project Plan

> Hand this file to Claude Code. Read it fully before doing anything.
> Work in phases. Ask before any remote or production command. Never commit secrets.

## 1. What we are building

A keepsake website for Simone and Adriaan's wedding. There is no professional photographer, so
guests' own photos are the record of the day. Guests scan a QR code, upload photos (and short
videos) from their phone, and everything appears in a **day timeline**: a scrolling story of the
day organised by moment (getting ready, ceremony, dinner, speeches, dancing...).

Goals:
- Very easy for guests: scan, enter a name, pick photos, done. No app, no account.
- Beautiful and personal to the couple, not a generic file dump.
- Costs (almost) nothing and stays reliable on the day.
- Lives on after the wedding as a memory page the couple can revisit.

Site name: **TBD** (ideas: "Kiekies", "Ons Dag", "Through Your Eyes"). Use a config value so
it can be changed in one place.

## 2. Decisions already made

| Topic | Decision |
|---|---|
| Frontend hosting | GitHub Pages (static site) |
| Repo | `JancoCalitz/Simone-Adriaan-Wedding` |
| Site origin | `https://jancocalitz.github.io` (site path `/Simone-Adriaan-Wedding/`) |
| Storage | Cloudflare R2, bucket `simone-adriaan-photos`, private (no public access, no r2.dev link) |
| Backend | One Cloudflare Worker, `wedding-api`, on the free workers.dev address |
| Index/metadata | Cloudflare D1 database `wedding-db` |
| Photo handling | Compress in the browser before upload; also upload a small thumbnail |
| Timeline concept | Photos placed by camera timestamp into the day's schedule |
| Backup plan | After the wedding, download the whole bucket and copy it to the couple's own Drive |
| Rejected | Google Drive as storage, Firebase (needs billing plan), Supabase free (1 GB, pauses) |

Suggested frontend stack: **Vite + React**, built to static files. Set Vite `base` to
`/Simone-Adriaan-Wedding/` for GitHub Pages. Keep dependencies small.

## 3. Current status

Done by the owner:
- [x] Empty GitHub repo created
- [x] Empty local folder opened in VS Code
- [x] Cloudflare account created
- [x] R2 enabled and bucket `simone-adriaan-photos` created (Automatic location, Standard class)
- [x] R2 CORS policy added for `https://jancocalitz.github.io` and `http://localhost:5173`

Setup progress (see section 4):
- [x] Local folder linked to the GitHub repo
- [x] Node, Git and `wrangler login` confirmed
- [x] D1 database, Worker and bindings (live at `https://wedding-api.calitzjanco.workers.dev`)
- [ ] Secrets `UPLOAD_CODE` and `ADMIN_CODE`
- [ ] Spending alert
- [ ] Everything in the build phases

## 4. Remaining setup

### Owner does these (Claude Code cannot)
1. Confirm `node -v` and `git --version` work, and run `npx wrangler login` then `npx wrangler whoami`.
2. Type the secrets themselves when prompted: `UPLOAD_CODE` and `ADMIN_CODE`.
3. Create a billing/usage alert in the Cloudflare dashboard (Notifications), if offered.
4. Later, only if needed for large videos: create an R2 API token (Object Read & Write, one bucket).
5. Enable GitHub Pages in the repo settings when there is something to publish.

### Claude Code does these (ask before each remote command)
1. Link the folder to the repo:
   ```
   git init
   git remote add origin https://github.com/JancoCalitz/Simone-Adriaan-Wedding.git
   git branch -M main
   ```
2. Create `.gitignore` first. It must include: `node_modules`, `dist`, `.dev.vars`, `.wrangler`, `*.key`, `.env*`.
3. Create D1: `npx wrangler d1 create wedding-db` and save the `database_id` in the Worker config.
4. Apply the schema (section 6) with `--remote`, then verify the `photos` table exists.
5. Create the Worker `wedding-api` in a `worker/` folder, with bindings:
   - R2 bucket binding name `PHOTOS` to `simone-adriaan-photos`
   - D1 binding name `DB` to `wedding-db`
6. Deploy once and confirm the workers.dev address responds.
7. Tell the owner the exact `wrangler secret put UPLOAD_CODE` and `ADMIN_CODE` commands to run.
8. Storage test: put and list a test object, then remove it.

## 5. Architecture

```
Guest phone --QR--> Static site (GitHub Pages)
                        | compress + thumbnail in browser
                        v
                 Worker API (wedding-api) --> R2 (original/compressed + thumb)
                        |                  --> D1 (one row per photo)
                        v
            Gallery/timeline reads list from Worker, images streamed via Worker
```

### Worker endpoints (all with a CORS allow-list for the site origin only)
- `POST /api/upload` : requires upload code header; validates type and size; creates a random
  id; stores the file and thumbnail in R2; inserts a row in D1.
- `GET /api/photos?cursor=...&moment=...` : paged list of non-hidden photos, newest/oldest by `taken_at`.
- `GET /api/img/:key` : streams an object from R2 with long cache headers (`immutable`).
- `POST /api/admin/hide` and `DELETE /api/admin/photo/:id` : require `ADMIN_CODE`.
- `GET /api/health` : simple check.

Rules:
- Object keys: `photos/{id}.jpg`, `thumbs/{id}.jpg`, `videos/{id}.mp4`. `id` is a random UUID, so two guests can never overwrite each other.
- Allowed types: JPEG, PNG, WebP, HEIC (converted client-side if possible), MP4/MOV for video.
- Size limits: images after compression should be under ~3 MB; videos max 30 seconds and a hard size cap. **Verify the current Workers request-body limit in Cloudflare's docs before allowing video through the Worker.** If it is too small, switch videos to presigned direct-to-R2 uploads (needs the R2 API token).
- The upload code is a light gate, not strong security. It travels in the QR link, so assume anyone with the link can upload. Add per-IP rate limiting if Cloudflare offers it on the free plan, and cap uploads per request.
- Never log or return secrets. Never expose the bucket publicly.

## 6. Database schema

```sql
CREATE TABLE photos (
  id TEXT PRIMARY KEY,
  object_key TEXT NOT NULL,
  thumb_key TEXT,
  guest_name TEXT,
  kind TEXT DEFAULT 'photo',
  moment TEXT,
  taken_at TEXT,
  uploaded_at TEXT DEFAULT CURRENT_TIMESTAMP,
  width INTEGER,
  height INTEGER,
  hidden INTEGER DEFAULT 0
);
CREATE INDEX idx_photos_taken ON photos(taken_at);
```
(If `thumb_key` is needed after the first deploy, add it with a migration, not by recreating the table.)

## 7. The day timeline (the special feature)

- The schedule lives in one config file: a list of moments with a start time and a title.
  Placeholder moments (the owner will confirm real ones): Getting ready, Ceremony, Photos,
  Drinks, Dinner, Speeches, First dance, Party.
- Each photo's time comes from, in order: EXIF `DateTimeOriginal` (read in the browser, e.g. with `exifr`) -> file last-modified -> upload time.
- Times are interpreted in `Africa/Johannesburg`.
- A photo is assigned to the moment whose start time is the latest one before its time.
- Page layout: a vertical timeline, one section per moment, with the guests' photos in a
  masonry/grid. Filter by moment and by guest ("Oom Piet's view").
- The admin can move a photo to a different moment if the timestamp was wrong.
- Lazy-load images, show thumbnails first, open full size in a lightbox, and page the results.
  This keeps Worker requests low (free tier is 100,000 requests per day).

## 8. Pages / screens

1. **Home / story**: names, date, a short welcome, the countdown before the day, link to the gallery.
2. **Upload** (opened by the QR code): enter name, choose photos, see progress, retry failures,
   a clear "you can also upload later from home" message.
3. **Timeline gallery**: the feature above.
4. **Missions** (optional, phase 4): fun photo prompts with tick-off.
5. **Guestbook / voice notes** (optional, phase 4).
6. **Live wall** (optional, phase 4): a fullscreen slideshow of newest photos for a screen at the venue.
7. **Admin** (hidden, behind `ADMIN_CODE`): hide/delete/move photos, download links.

## 9. Build phases

**Phase 0: Setup.** Section 4 items. End state: Worker deployed, bucket and DB connected, health check OK.

**Phase 1: Core.** Vite + React scaffold, home page, upload page with client-side compression and
EXIF reading, Worker upload endpoint, photos list endpoint, basic gallery. Test with real phone photos.

**Phase 2: Timeline.** Schedule config, moment assignment, timeline layout, filters, lightbox,
lazy loading, admin hide/delete/move.

**Phase 3: Polish and safety.** Design pass (section 10), rate limiting, error states, offline/retry
upload queue, `noindex` meta tag, deploy to GitHub Pages (GitHub Actions or `gh-pages`), QR code
generation, printable QR/seat-card layout.

**Phase 4: Extras (only if time).** Missions, voice-note guestbook, live wall, post-wedding story page.

**Phase 5: Before the day.** Test on 5-10 real phones including older Androids and weak signal.
Remove `localhost` from the CORS policy. Set the upload code. Dry-run with friends.

**Phase 6: After the day.** Download the whole bucket and copy it to the couple's Drive. Switch the
site to "memory mode" with a thank-you. Consider turning uploads off.

## 10. Design direction (to confirm with the owner)

- Warm, personal, photo-first. Avoid generic template look.
- Style and colours: **TBD** (ask the owner what Simone and Adriaan like).
- Mobile first: most guests will be on phones. Large tap targets, simple one-handed upload.
- Accessible: good contrast, alt text from guest name/moment, works without heavy JavaScript on the home page.
- Languages: possibly English with some Afrikaans touches. Confirm with the owner.

## 11. Open questions for the owner

- Site name?
- Wedding date, venue, and real schedule times?
- Style, colours, any inspiration?
- Language (English, Afrikaans, both)?
- Do the couple want guests to see everyone's photos live, or only after the wedding?
- Should videos be allowed, and how long?
- Should the site stay up permanently, or for a set time after the wedding?

## 12. Safety rules for Claude Code

- Ask before any `--remote` command, any deploy, and any command that changes cloud resources.
- Never print, log or commit secrets (`UPLOAD_CODE`, `ADMIN_CODE`, R2 keys). Secrets are set with `wrangler secret put` by the owner.
- Never make the bucket public or enable `r2.dev`.
- Never commit photos or test uploads to the repo.
- Keep a note of what each command did, so the owner can follow along.
- If something is unclear or a limit is uncertain, check Cloudflare's current docs or ask, rather than guessing.
