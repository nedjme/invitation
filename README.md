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
   names in *Settings → The couple*), and
   [`0003_sound.sql`](supabase/migrations/0003_sound.sql) (the sound settings).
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
  invitation as prints clipped to the gold thread (the first five; three on
  phones); a tap lifts one up to look at closely, and from there the guest can
  swipe through all of them. The chapter stays hidden until you add one. Images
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
  components/invitation/  envelope-intro (the 3D envelope), stage (the chapters, one screen each),
                          gallery (the photo lightbox), RSVP, seal-reply (sealing the reply),
                          countdown, guestbook, finale
  components/threads/     the gold threads: one canvas, drawn in 3D perspective
  components/brand/       the N × A emblem (static, animated, tilt) and the wax seal
  components/audio/       sound provider + on/off & volume control
  components/fx/          canvas particles, gold leaf, letter-by-letter text, the landing page's light
  lib/fx/                 the phone's tilt (one shared listener) and haptics
  lib/brand/emblem.ts     the emblem's geometry (single source for every version)
  lib/audio/              Web Audio engine (original score + effects) & file manifest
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
- **Opens are counted** only when a guest actually touches the invitation, so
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
Garamond (names, headings) with DM Sans. Geometric motifs (the eight-pointed
star, tone-on-tone zellige, a mashrabiya light) are used sparingly, and every
animation respects *reduce motion*.

**The emblem.** An engraved monogram: a tall A interlaced with a broad N (the A
holds the N on the left, the N holds the A on the right), heavy strokes
line-engraved, hairlines traced by a double contour, curled terminals and an
eight-pointed star as the crown. It is drawn at three levels of detail (full,
medium, simple) so the engraving stays crisp from the hero to the favicon; the
`Emblem` component picks the level from its size. Every version is
built from [`src/lib/brand/emblem.ts`](src/lib/brand/emblem.ts);
`npm run brand` writes the files in [`public/brand/`](public/brand/): gold,
embossed, embossed on olive, monochrome (walnut, ivory, black) and the favicon
(also copied to `src/app/icon.svg`).

**The opening.** Six gold threads spiral up out of the dark like comets, each
trailing light; they close in and twist into one cord, and its glowing tip runs
round the outline of an envelope, laying the edge in a single stroke. The deep
forest-green paper, addressed to the guest in brass foil, then appears inside it.
The envelope is tied with one more gold thread: the guest pulls it (drag the
brass charm, or just tap; this also unlocks sound) and it slides off. From
there everything happens by itself: the envelope turns over, the flap swings
open onto a zellige liner, the letter is drawn out with the emblem engraving
itself in gold, the envelope falls away and the letter unfolds while the
threads orbit it. "Discover your invitation" steps into it. It is built with
CSS 3D (no WebGL). The light follows the pointer on desktop and the phone's own
tilt on mobile (iPhones ask permission on the first tap). Returning guests
(same browser session) go straight to the invitation, *Skip* is always there,
and with *reduce motion* the open letter is shown directly.

**The story.** The invitation is told in chapters, one screen each, with no
scrolling: a cover, *A letter for you*, *Our moments* (only with photos),
*The day*, *The ceremony*, *The evening*, *Your answer* and, if it is on, the
guestbook. The guest moves on with the button at the bottom (it names the next
chapter), a swipe, the arrow keys or one flick of the wheel or trackpad; the
dots jump to any chapter. Each time, the same gold threads leave the shape
they were in, swing out through depth and re-form around the new scene: the
emblem's eight-pointed star on the cover, a braided frame around the letter,
the line the photographs hang from, two linked rings around the date, a
Moorish horseshoe arch around the ceremony, a crescent moon and stars over the
evening, and an infinity knot over the reply. The scenery changes with them
(ivory, linen, olive at dusk, a night sky). The threads are one canvas drawn in
perspective, in [`src/components/threads/field.tsx`](src/components/threads/field.tsx);
with *reduce motion* they are drawn still and the chapters simply fade.

**The embroidery.** Once the threads have settled into a shape, a needle of
light sews finer work into it in gold running stitch and French knots: on the
envelope's face a seam inside the frame, the emblem's star at each corner, a
sun of stitches round the monogram and a leafy vine either side. Turned over,
the back is embroidered too: seams inside every fold, which together make a
frame, a sun of stitches round the brass button and a rosette below it; the
folded letter's cover has a double frame with a star at each corner, and once
the letter has unfolded the needle sews its frame, from the star at the top,
down both sides and across the fold, to meet at the bottom. In the story, a sunburst round the cover's star, rosettes on the letter's corners, a stitched
orbit round the rings, a polylobed Moorish arch inside the ceremony's arch, a
constellation in the night sky. The envelope's embroidery is SVG on the paper
itself (so it tilts and turns with it); the rest is part of the thread canvas.

**The answer.** The reply is a short ritual, one question per screen, and the
threads draw a small symbol above each: the knot for *will you come?*, one
loop of thread per guest while they count their party, a horseshoe doorway
with a lantern for *a place to stay*, a tagine for the table, a little
envelope for their message, and the emblem's star over the reply card they
check before sending. Single choices move on by themselves; food is a set of
choices (everything, vegetarian, vegan, pescatarian, halal, gluten-free,
lactose-free, or an allergy written in), saved as plain words in the
`dietary` field. The extra questions from the admin each get their own step.
On the reply card any line can be tapped to change it, and a guest who
changes an earlier reply starts there.

**Sealing the reply.** When a guest says yes, their reply card slides into a
green envelope, the flap folds shut, and they press the wax seal onto it
themselves. Gold leaf bursts from the seal and keeps fluttering down into the
final scene as the envelope flies off to the couple. A "no" (and *reduce
motion*) goes straight to the final scene.

### Time zone

The ceremony is stored as a wall-clock time plus `Europe/Paris`. The server
turns it into one exact instant (13:30 CEST = 11:30 UTC), so the countdown and
calendar invites are correct for guests anywhere in the world.

### Sound

**Music.** Seven recorded oud / Andalusian tracks are bundled in
`public/audio/music/` (listed in [`src/lib/audio/tracks.ts`](src/lib/audio/tracks.ts)).
Pick one by ear in *Admin → Settings → Sound & music* (each has a ▶ preview),
or paste your own track, or use the score generated in the browser. They come
from Pixabay under the Pixabay Content License (free on a website, no credit
needed); Pixabay labels most of them as AI-generated. Once you've chosen,
delete the files you don't use.

**Effects** (the thread untied, the envelope turning, paper, chimes, turning
to the next chapter, the "yes" bloom, stamping the reply, the envelope flying
off)
are synthesised with Web Audio and timed to the animation. Nothing plays until
the guest's first tap; the on/off and volume control (music and effects
separately) sits in a corner and is remembered for the browser session. To
replace an effect with a recording, put the file in `public/audio/sfx/` and
list it in [`src/lib/audio/manifest.ts`](src/lib/audio/manifest.ts).

**On phones.** Phones only allow sound to start from a finished gesture (a tap
lifting off, a click, a key), not from a finger going down or dragging, so
every such gesture wakes the sound if it is still asleep and starts music that
was asked for too early. On iPhone the page asks to play like a music player
(the `audioSession` API in Safari 17+, a silent looping clip on older iOS), so
it is heard even with the ring/silent switch on; the guest can still turn it
off with the sound control.

