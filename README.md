# N & A — Digital wedding invitation

Personal, animated wedding invitations for **Nedjm Eddine Farah & Ayoub Sadry**
(Saturday 22 May 2027, 13:30, Mairie de Trappes), with RSVP, accommodation
tracking, a guestbook and a private admin dashboard.

**Stack:** Next.js 16 (App Router, Cache Components) · TypeScript · Tailwind CSS 4 ·
Framer Motion · Supabase (Postgres + Auth) · Zod.

---

## 1. Try it right away (demo mode)

```bash
npm install
npm run dev
```

Without Supabase credentials the app runs in **demo mode**: data lives in memory
(it resets when the server restarts), the admin needs no password, and sample
guests are pre-loaded.

| Page | URL |
| --- | --- |
| Admin dashboard | http://localhost:3000/admin |
| Invitation (French, already accepted) | http://localhost:3000/invitation/demo-camille-0f3a9c2e7b |
| Invitation (English, no reply yet) | http://localhost:3000/invitation/demo-sarah-6d1e8b4a20 |

Demo mode is **never** switched on automatically in production. A production
build without Supabase credentials won't serve any data, so the admin can't be
left open by mistake.

## 2. Go live with Supabase

1. Create a project at [supabase.com](https://supabase.com). The Paris region
   (`eu-west-3`) is the best fit.
2. **SQL Editor →** paste and run [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql).
   If you ran it before the design refresh, also run
   [`0002_maghrebi_theme.sql`](supabase/migrations/0002_maghrebi_theme.sql)
   (it also sets the second partner to "Ayoub Sadry"; you can instead edit the
   names in *Settings → The couple*).
3. **Authentication → Users → Add user**: create one account for each of you
   (e-mail + password). Turn off public sign-ups in
   *Authentication → Providers → Email*.
4. Allow those two e-mails into the dashboard (SQL Editor):
   ```sql
   insert into public.admin_users (email) values
     ('first.admin@example.com'),
     ('second.admin@example.com');
   ```
5. Fill in `.env` (copy it from `.env.example`). The keys are under
   *Project settings → API Keys*:
   ```
   NEXT_PUBLIC_SITE_URL=http://localhost:3000        # your real domain once deployed
   NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…
   SUPABASE_SECRET_KEY=sb_secret_…                   # secret — server only
   ```
   The legacy names `NEXT_PUBLIC_SUPABASE_ANON_KEY` and
   `SUPABASE_SERVICE_ROLE_KEY` also work. While any value is still a
   placeholder, the app stays in demo mode.
6. `npm run dev`, then sign in at `/admin/login`.

### Deploy (Vercel recommended)

Import the repository into Vercel, add the four environment variables above,
and deploy. Set `NEXT_PUBLIC_SITE_URL` to your final domain: it is the base of
every invitation link and link preview.

## 3. Daily use

- **Guests →** add guests one by one or paste a list ("Add several"). Each guest
  gets a unique link like `/invitation/tKNOjTkNlq1CSuoB_vkOtwn7`.
- Share with the round buttons: **copy**, **WhatsApp** (pre-filled message in
  the guest's language; French `06…` numbers are converted to `+33`),
  **e-mail**, or the phone's **Share…** sheet.
- **⋯ / click a name →** full reply, the guest's own preview link (`?preview=1`),
  regenerate the link (the old one stops working at once), revoke it, reset the
  reply, or delete the guest.
- **Settings →** date, time, venue, restaurant (hidden from guests until you
  switch on *Show the restaurant*), wording in English and French, dress code,
  RSVP deadline / close replies, extra questions, accent colour & paper,
  countdown, guestbook, optional music.
- **Photos →** an optional gallery of your own photographs, shown on the
  invitation in arch-shaped frames. It stays hidden until you add one. Images
  are resized in the browser, stored in a private Supabase Storage bucket
  (`wedding-photos`, created automatically on the first upload) and served to
  guests through links that expire after a day. Up to 12 photos.
- **Export CSV** (Guests, Accommodation and Guestbook pages): all guests,
  attending, declined, pending, accommodation, guestbook. Tick *French Excel
  format* if Excel puts everything in one column.

## 4. How it is built

```
src/
  app/
    invitation/[token]/   guest page (+ /calendar .ics download)
    invitation/actions.ts markOpened · submitRsvp · signGuestbook
    admin/(dashboard)/    overview · guests · accommodation · guestbook · photos · settings
    admin/actions.ts      all admin mutations (each re-checks admin rights)
    admin/export/[kind]/  CSV exports
    opengraph-image.tsx   generic link-preview image (no guest data)
  components/invitation/  envelope, sections, RSVP, countdown, guestbook, finale
  components/admin/       dashboard UI
  components/ornaments    arch, eight-pointed star, zellige, lattice, olive sprig
  lib/theme.ts            accent (olive · terracotta · walnut) & paper presets
  lib/data/               storage interface → Supabase or in-memory demo
  proxy.ts                admin session guard (Next 16's replacement for middleware)
supabase/migrations/      schema, RLS, atomic "opened" counter
```

### Security & privacy

- **Unguessable links:** 144-bit random tokens. No database ids or names appear
  in URLs.
- **The browser never talks to the database.** Row Level Security is enabled
  with no policies for `anon`/`authenticated`. All reads and writes go through
  the server with the service-role key, after checking either a valid
  invitation token or an administrator session listed in `admin_users`.
- **Server-side checks** on every reply: the RSVP deadline, the open/closed
  switch, and each guest's maximum number of attendees.
- **Opens are counted** only when a guest actually opens the envelope, so
  WhatsApp's link-preview bot doesn't count. Admin previews (`?preview=1`) are
  not counted either.
- **Link previews** show only the couple's names and the date.
- **Private by default:** `noindex`, `Referrer-Policy: no-referrer` (so
  invitation URLs never leak to Google Maps and similar), and no framing.
- **CSV exports** are protected against spreadsheet formula injection.

### Design

Contemporary Maghrebi: ivory `#F7F4ED` and limestone `#EAE2D4` lead, deep olive
`#34483B` marks the important moments, terracotta `#B17B55` and antique brass
`#C5A66D` are accents only, text is dark walnut `#44352F`. Type is Cormorant
Garamond (names, headings) with DM Sans. Architectural motifs — horseshoe
arches, the eight-pointed star, tone-on-tone zellige, a lattice divider — are
used sparingly, and every animation respects *reduce motion*.

### Time zone

The ceremony is stored as a wall-clock time plus `Europe/Paris`. The server
turns it into one exact instant (13:30 CEST = 11:30 UTC), so the countdown and
calendar invites are correct for guests anywhere in the world.

### Music

Paste an MP3 link in *Settings → Look & feel* (or drop a file in
`public/audio/` and use `/audio/your-file.mp3`). It never autoplays. Use a
track you have the rights to share.
