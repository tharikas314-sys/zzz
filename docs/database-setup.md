# Phase 2: database setup

Do these steps in order. The app screens still use demo data until Phase 3 connects them.

## 1. Add the files to your repository
In your Codespace, drag `civicloop-phase2.zip` into the top level of the file list, then:

```bash
cd /workspaces/$(basename "$GITHUB_REPOSITORY")
unzip -o civicloop-phase2.zip
rm civicloop-phase2.zip
```

## 2. Create the Supabase project
1. Sign up at https://supabase.com and press **New project**.
2. Name it `civicloop`, choose a region near Chennai (Mumbai if offered) and set a strong database password. Save that password privately.
3. Leave the Data API on. Leave "automatically expose new tables" off: the scripts grant access themselves.

Use a new, empty project kept only for this demo.

## 3. Create the database
Open **SQL Editor**. For each file below: open it in Codespaces, copy **everything**, paste into a new query and press **Run**.
Wait for "Success" before the next one.

1. `supabase/migrations/001_tables.sql`
2. `supabase/migrations/002_security.sql`
3. `supabase/migrations/003_functions.sql`
4. `supabase/migrations/004_storage_realtime.sql`

The editor may warn about new tables without RLS, or about destructive statements. That is expected here: file 002 turns RLS on, and its `revoke` lines only remove permissions. Confirm and continue.

Run each file **once**. Each is all-or-nothing, so if one fails nothing from that file is saved. Copy the error and share it.

## 4. Get your keys
Open **Project Settings → API Keys** (create the new keys if asked). You need:

| What | Looks like | Where it goes |
|---|---|---|
| Project URL | `https://xxxx.supabase.co` | `SUPABASE_URL` |
| Secret key | `sb_secret_...` | `SUPABASE_SERVICE_ROLE_KEY` |
| Publishable key | `sb_publishable_...` | Phase 3 (frontend) |

The secret key can read and change everything. Never paste it into chat, frontend files or GitHub.

## 5. Add the demo accounts and data
```bash
cd /workspaces/$(basename "$GITHUB_REPOSITORY")/supabase
cp .env.example .env
```
Open `supabase/.env`, fill in the two values and save. Then:

```bash
npm install
npm run seed
```
Expected last line: `Complaints ready: 29 (29 added now), photos: 47`.
Running it again is safe and shows `(0 added now)`. It also resets the demo passwords to `demo1234`, so never run it on a real project.

## 6. Check it
- Paste `supabase/checks/verify.sql` into the SQL Editor and run it. `actual` should match `expected`.
- **Authentication → Users** lists the 10 demo accounts.
- **Storage → complaint-photos** holds the placeholder photos, and the bucket is private.

Then save your work. Check that `.env` is **not** in the list that `git status` prints.
```bash
cd ..
git status
git add .
git commit -m "Add CivicLoop Phase 2 database"
git push
```

## What the database enforces
| Who | Can read | Can write directly |
|---|---|---|
| Public (not signed in) | Public statistics, department scores, map points through functions. No tables. | Nothing |
| Citizen | Own complaints and their photos, history and notifications | Own name, phone, "read" mark |
| Department | Complaints assigned to it | Own name, phone, "read" mark |
| Administrator | Everything | Own name, phone, "read" mark |
| Deactivated account | Nothing | Nothing |

All other changes will go through the Phase 3 backend, which holds the secret key.

## Backup
Do not rely on automatic backups on a free plan. Export your own copy, outside the repository (the files contain personal data).
In Supabase press **Connect**, copy the **Session pooler** connection string and put your database password into it.

```bash
mkdir -p ~/civicloop-backup && cd ~/civicloop-backup
read -rs DB_URL   # paste the connection string, then press Enter
npx supabase db dump --db-url "$DB_URL" -f roles.sql --role-only
npx supabase db dump --db-url "$DB_URL" -f schema.sql
npx supabase db dump --db-url "$DB_URL" -f data.sql --use-copy --data-only -x "storage.buckets_vectors" -x "storage.vector_indexes"
```
Download the three files to your computer. **Photos are not in a database dump**: download them from Storage separately.

## Restore (into a new, empty project)
Set `DB_URL` to the **new** project's connection string:

```bash
cd ~/civicloop-backup
psql --single-transaction --variable ON_ERROR_STOP=1 \
  --file roles.sql --file schema.sql \
  --command 'SET session_replication_role = replica' \
  --file data.sql --dbname "$DB_URL"
psql "$DB_URL" -f /workspaces/$(basename "$GITHUB_REPOSITORY")/supabase/restore/after-restore.sql
```
Then upload the photos again with the same folder names and run `checks/verify.sql`.
If PostGIS errors appear, enable the `postgis` extension (schema `extensions`) under **Database → Extensions** first.
Official guide: https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore

These backup and restore commands have not been tried against a live project yet.
