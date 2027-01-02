# Run CivicLoop (Phase 3) in GitHub Codespaces

You need three things: your Supabase project, the backend (port 4000) and the frontend (port 5173).

## 0. Database first

Finish steps in [database-setup.md](database-setup.md) (migrations 001 to 004, then the seed).
Then, in Supabase, open **SQL Editor**, paste all of `supabase/migrations/005_workflows.sql` and press **Run**. Run it once only.

For the demo, also turn **off** "Confirm email" (Authentication → Sign In / Providers → Email). Otherwise new registrations must click an email link before signing in.

## 1. Add the files

Drag `civicloop-phase3.zip` into the Codespaces file list, then in the terminal, from the repository's top folder:

```bash
unzip -o civicloop-phase3.zip   # replaces older files with the new ones
rm civicloop-phase3.zip
rm -rf frontend/src/demo        # the old demo data is no longer used
node -v                         # must be 22.12 or newer
```

If the version is older, run `nvm install 22` (and repeat `nvm use 22` in every new terminal).

## 2. Keys

In Supabase, open **Project Settings → API Keys** (the project URL is also shown under **Connect**).

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```

| File | Setting | Value |
|---|---|---|
| `backend/.env` | `SUPABASE_URL` | project URL |
| `backend/.env` | `SUPABASE_SERVICE_ROLE_KEY` | **secret** key (`sb_secret_...`) |
| `frontend/.env.local` | `VITE_SUPABASE_URL` | project URL |
| `frontend/.env.local` | `VITE_SUPABASE_ANON_KEY` | **publishable** key (`sb_publishable_...`) |

Leave `VITE_API_URL` empty. The secret key goes only in `backend/.env`. Never paste it into the frontend, GitHub or a chat.

## 3. Start (two terminals)

Terminal 1:

```bash
cd backend
npm install
npm run dev        # should say: CivicLoop API listening on port 4000
```

Terminal 2 (press **+** in the terminal panel):

```bash
cd frontend
npm install
npm run dev
```

Open port **5173** in the browser. Port 4000 can stay private: the frontend forwards `/api` to it.
Restart a server after changing its `.env` file.

## 4. Check it works

1. `curl http://localhost:4000/health` prints `{"status":"ok"}`.
2. `/public` shows totals from your database.
3. Sign in as `arjun@civicloop.demo` / `demo1234` and report a *Road damage* issue with a photo.
4. Sign in as `roads@`: accept, start work, submit a resolution photo.
5. Sign in as `arjun@`: confirm with a rating, or reject to reopen.
6. Sign in as `admin@`: dashboard, duplicates, users, settings.
7. Realtime: keep a citizen page open in one browser and change the complaint in a private window. The page should update within a few seconds; if not, refresh and report it.

## If something fails

| Message | Likely cause |
|---|---|
| Missing SUPABASE_URL | `backend/.env` not created or empty |
| Cannot reach the server | backend terminal is not running |
| Supabase is not set up | `frontend/.env.local` missing; restart the frontend |
| Something went wrong | read the backend terminal; often migration 005 was not run |

## Save to GitHub

```bash
git add .
git status          # .env and .env.local must NOT be listed
git commit -m "Add CivicLoop Phase 3 backend"
git push
```
