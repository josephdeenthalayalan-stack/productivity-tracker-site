# Productivity tracker (site front end)

Web front end for an internal productivity tracker used by a rights and permissions
data management team. Members sign in with an Employee ID, start and pause timers
against a title, and leads get dashboards, assignment tools, quality and doubt
queues, announcements and a production vs QC log compare.

The site runs as a Cloudflare Worker named `lingering-rice-6a65`, serving these
static files. Data, sign-in and every write go through a Supabase project; the
Supabase side is not part of this repository.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The single page: sign-in, team picker, sidebar and every view shell |
| `style.css` | All styling |
| `config.js` | Runtime config: Supabase URL, public anon key, roster, leave days, roles |
| `app.js` | Sign-in, session, assignments, timers, team workload, activity |
| `dash2.js` | Lead dashboard |
| `p1.js` | Lead tools, part 1 |
| `p3.js` | Lead tools, part 2 |
| `m4a.js` | Quality, doubts and announcements |
| `compare.js` | Production vs QC log compare (reads two workbooks in the browser) |

There is no build step. The browser loads the files as they are.

## How it talks to the backend

Every call goes to Supabase edge functions, with the anon key as the `apikey`
header and the user's session token as `Authorization`:

- `dynamic-responder` - sign-in
- `dashboard-api` - dashboard and workload data
- `assign-api` - assignment actions
- `timer-action` - start, pause and stop
- `lead-tools` - quality, doubts and announcements
- `site-sync` - receives pushes from the Apps Script tracker (server to server, not called from this front end)

The Supabase project also holds the login tables and the `assignments` table. The
Apps Script tracker pushes rows to it and a nightly job reconciles.

## Configuration and secrets

`config.js` holds the Supabase project URL and the **anon** key. Both are public:
the browser bundle has always shipped them to every visitor, and the anon key is
the row-level-security-limited key, not the service key. Nothing else secret is in
this repository.

These live only in Supabase secrets and must never be committed here:

- the Supabase service role key
- `SITE_SYNC_KEY` (shared secret between the Apps Script tracker and `site-sync`)
- `ALLOWED_ORIGIN` (the exact site origin allowed to call the login function)

If you deploy your own copy, set your own values for those three.

## Deploying

1. Zip these files at the root (no extra folder inside the zip).
2. In Cloudflare, open the Worker `lingering-rice-6a65` and upload the zip as a
   new deployment.
3. Make sure the Supabase `ALLOWED_ORIGIN` secret matches the site origin you are
   serving from, with no trailing slash.

A second Cloudflare application would create a separate site, and its logins would
be blocked until `ALLOWED_ORIGIN` names that origin too.

## Placeholder data

This public copy carries placeholder values for anything that identifies a person.
The member roster, the employee IDs and the names in the sample/demo data are
labels such as `Member 01` and `000001`. The live site keeps the real roster in the
database, not in `config.js`.

## Backend configuration (placeholders)

The front end needs a Supabase project and six edge functions. To run your own
copy, replace these in `config.js` and in the Supabase secrets:

```js
window.TRACKER_CONFIG = {
  SUPABASE_URL: "https://YOUR-PROJECT-REF.supabase.co",
  ANON_KEY: "YOUR-PUBLIC-ANON-KEY",   // public: shipped to every browser
  ...
};
```

Supabase secrets (server side, never in this repository):

| Secret | Used by |
| --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | every edge function that writes |
| `SITE_SYNC_KEY` | `site-sync`, shared with the Apps Script tracker |
| `ALLOWED_ORIGIN` | `dynamic-responder`, the exact site origin, no trailing slash |

The edge functions themselves are not in this repository.

## Provenance

Captured from the deployed site on 31 December 2026. The repository is the front
end only. The Apps Script side (tracker, SiteSync) and the Supabase functions live
in their own projects.
