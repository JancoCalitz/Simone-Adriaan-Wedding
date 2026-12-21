# Simone & Adriaan Wedding Memory Site: Project Plan

> Hand this file to Claude Code. Read it fully before doing anything.
> Work in phases. Ask before any remote or production command. Never commit secrets.

## 1. What we are building

A keepsake website for Simone and Adriaan's wedding. There was a photographer on the day too, and
guests' own photos are the record of the day. Guests scan a QR code, upload photos (and short
videos) from their phone, and everything appears in a **day timeline**: a scrolling story of the
day organised by moment (getting ready, ceremony, dinner, speeches, dancing...).

Goals:
- Very easy for guests: scan, pick photos, done. No app, no account.
- Beautiful and personal to the couple, not a generic file dump.
- Costs (almost) nothing and stays reliable on the day.
- Lives on after the wedding as a memory page the couple can revisit.

Site name: **Simonè & Adriaan Wedding** (set in `src/config.js`).

The site covers two events, each with its own tab and its own photos:
- **Wedding**: 19 December 2026
- **Kitchen Tea / Bachelors**: 13 December 2026 (one shared tab)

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
| Events | Two tabs: Wedding, and Kitchen Tea / Bachelors. Each photo has an `event` value |
| Upload code | None. Guests scan and upload. No names either: photos show no names |
| Who sees photos | Anyone with the link, live: an open gallery looks for new photos every 30 seconds |
| Videos | Not now; possibly later |
| Languages | English and Afrikaans, with a switch |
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
- [x] Secret `ADMIN_CODE` (the only secret; guests need no code)
- [ ] Spending alert
- [x] Phase 1 code: site, upload, gallery, both tabs, both languages
- [x] Site published at `https://jancocalitz.github.io/Simone-Adriaan-Wedding/` (every push to `main` republishes it)
- [x] Full-screen photos (swipe, arrows), single and multiple download, admin remove/restore/delete
- [x] Personal home screen (main photo, 4 looping photo blocks, a verse, both celebrations), printable table cards
- [x] Installable as an app on phones and computers (web app manifest; works online only)
- [ ] Home screen photos and story words added by the owner
- [x] Uploading, admin and deleting tested by the owner on a phone
- [ ] Remaining build phases

## 4. Remaining setup

### Owner does these (Claude Code cannot)
1. Confirm `node -v` and `git --version` work, and run `npx wrangler login` then `npx wrangler whoami`.
2. Set the `ADMIN_CODE` secret themselves.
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
7. Tell the owner how to set the `ADMIN_CODE` secret.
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
- `POST /api/original/:id` : stores the full-size JPEG (max 40 MB) for downloads. The browser first wipes the
  GPS location and leaves the picture untouched. `POST /api/upload` then adds the photo itself.
- `POST /api/upload` : open to anyone with the link; validates type and size; creates a random
  id; stores the file and thumbnail in R2; inserts a row in D1.
- `GET /api/photos?cursor=...&moment=...` : paged list of non-hidden photos, newest/oldest by `taken_at`.
- `GET /api/img/:key` : streams an object from R2 with long cache headers (`immutable`).
- `POST /api/admin/login` : swaps `ADMIN_CODE` for a 12-hour login; about 5 tries a minute per visitor.
- `POST /api/admin/photos` : remove (hide), restore, or delete forever. Only removed photos can be deleted.
- `GET /api/photos?removed=1` : the removed photos, admin only.
- `GET /api/home` : photos picked for the home screen. `POST /api/admin/home/photo` adds one;
  `POST /api/admin/home` changes the order or words, or deletes one.
- `GET /api/admin/storage` : size of all files, admin only. The site shows it as a bar after login and warns
  from 80% of the free 10 GB.
- `GET /api/health` : simple check.

Rules:
- Object keys: `originals/{id}.jpg` (download), `photos/{id}.jpg` (screen, max 3000 px), `thumbs/{id}.jpg`, `videos/{id}.mp4`. `id` is a random UUID, so two guests can never overwrite each other.
- Allowed types: JPEG, PNG, WebP, HEIC (converted client-side if possible), MP4/MOV for video.
- Size limits: originals 40 MB, the copy for the screen ~3 MB; videos max 30 seconds and a hard size cap. **Verify the current Workers request-body limit in Cloudflare's docs before allowing video through the Worker.** If it is too small, switch videos to presigned direct-to-R2 uploads (needs the R2 API token).
- There is no upload code, by the owner's choice: uploading must be as easy as possible. Anyone with the link
  can upload. A high per-network rate limit stops floods, and the admin can remove photos.
- Never log or return secrets. Never expose the bucket publicly.

## 6. Database schema

```sql
CREATE TABLE photos (
  id TEXT PRIMARY KEY,
  object_key TEXT NOT NULL,
  thumb_key TEXT,
  guest_name TEXT, -- no longer used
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
Changes after the first version are in `worker/migrations/`. `0001_add_event.sql` adds the `event`
column (`wedding` or `kitchen-tea`) and an index for it. `0002_home_and_messages.sql` adds the `home_photos`
table. Its `messages` table is removed again by `0003_drop_messages.sql`. `0004_add_original.sql` adds the
full-size file (`original_key`, `original_bytes`); photos from before it have none and download the screen copy.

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

1. **Home / story**: one main photo with names, date and countdown ("Married on..." afterwards), five Bible
   passages that change every 30 seconds (with dots and swiping),
   their story, a section for each celebration and a thank you to the guests. Four rounded photo blocks sit
   next to the words and rotate, in random order, through the photos in the R2 folder `rotating/`. The admin
   adds those on the upload page ("Home page", only shown after login) or by hand in the Cloudflare dashboard
   (JPG, PNG or WebP), and removes them in the dashboard. While that folder is empty, two blocks
   show the kitchen tea photos and two the wedding photos that guests added. All the words are in
   `src/i18n.js`. The admin picks the photos on the site itself,
   so private photos never go into the public repo.
2. **Upload** (opened by the QR code): choose photos, see progress, retry failures,
   a clear "you can also upload later from home" message.
3. **Timeline gallery**: the feature above.
4. **Missions** (optional, phase 4): fun photo prompts with tick-off.
5. **Guestbook / voice notes** (optional, phase 4).
6. **Live wall** (optional, phase 4): a fullscreen slideshow of newest photos for a screen at the venue.
7. **Admin** (small button at the bottom right, asks for `ADMIN_CODE`): remove, restore and delete
   photos inside the gallery. Moving photos between moments comes with the timeline.

## 9. Build phases

**Phase 0: Setup.** Section 4 items. End state: Worker deployed, bucket and DB connected, health check OK.

**Phase 1: Core.** Vite + React scaffold, home page, upload page with client-side compression and
EXIF reading, Worker upload endpoint, photos list endpoint, basic gallery. Test with real phone photos.

Because the wedding is on 19 December 2026, publishing to GitHub Pages and QR codes (`npm run qr`) were
moved here from Phase 3. The order before the day is: publish, test on real phones, print the QR codes.

**Phase 2: Timeline.** Schedule config, moment assignment, timeline layout, filters, admin move.
(Full-screen view, lazy loading and admin remove/delete are already done.)

**Phase 3: Polish and safety.** Design pass (section 10), rate limiting, error states, offline/retry
upload queue.

**Phase 4: Extras (only if time).** Favourites shown on the home screen, missions, voice-note guestbook, live wall, post-wedding story page.

**Phase 5: Before the day.** Test on 5-10 real phones including older Androids and weak signal.
Remove `localhost` from the CORS policy. Dry-run with friends.

**Phase 6: After the day.** Download the whole bucket and copy it to the couple's Drive. Switch the
site to "memory mode" with a thank-you. Consider turning uploads off.

## 10. Design direction (to confirm with the owner)

- Warm, personal, photo-first. Avoid generic template look.
- Style and colours: grass green and sky blue from the wedding palette, headings in Playfair Display (top of `src/styles.css`).
- Mobile first: most guests will be on phones. Large tap targets, simple one-handed upload.
- Accessible: good contrast, alt text from the time taken, works without heavy JavaScript on the home page.
- Languages: English and Afrikaans (text is in `src/i18n.js`).

## 11. Open questions for the owner

- Real schedule times for the timeline? (Not known yet; needed for Phase 2.)
- Should the site stay up permanently, or for a set time after the wedding?

## 12. Safety rules for Claude Code

- Ask before any `--remote` command, any deploy, and any command that changes cloud resources.
- Never print, log or commit secrets (`ADMIN_CODE`, R2 keys). Secrets are set with `wrangler secret put` by the owner.
- Never make the bucket public or enable `r2.dev`.
- Never commit photos or test uploads to the repo.
- Keep a note of what each command did, so the owner can follow along.
- If something is unclear or a limit is uncertain, check Cloudflare's current docs or ask, rather than guessing.
