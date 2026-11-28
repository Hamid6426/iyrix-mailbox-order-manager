# AI worklog

Tool: Claude Code CLI.

## Planning approach

1. Read the brief with Claude Code and questioned the rules that were unclear.
2. Built the foundation first: containers, database, tooling, schema, migration.
3. Built one slice at a time, with short prompts and a check after each: seed, state machine, order creation, login, admin, worker, customer pages.
4. For the two large UI slices (admin and customer) used a multi-agent workflow. A lead wrote the shared contract and acceptance criteria. Read-only scouts studied the Next.js docs and the existing code. Two builders owned separate files. Separate agents ran lint, format, build and tests. Prover agents judged each criterion with file and line evidence.
5. Checked behaviour, not only green tests: removed safeguards to confirm tests fail, ran the app and two workers live, and used the browser for the screens.

The order differed from the brief's priority list: the admin screens came before the worker.

After the first version of these documents:

- Reorganised the folders, redesigned the pages with Radix Themes, and moved boundary types to `src/types`.
- Checked every screen and flow in the browser.
- Renamed files with role suffixes, such as `order.service.ts`.
- Merged the three Compose files and two env files into one of each, as there is no production deployment.
- Added sign out and a home page.

### Commit history

Not every commit was made as its code was written. The state machine, order creation, login page, attempt limit and admin work were built first, then committed in build order as seven commits. The worker and customer pages were also split into commits after they were built. Each of those commits was checked on its own (type check, lint, tests, format, build). Commit times are real.

## Key prompts

1. Foundation:
   > Configure docker-compose.yml, docker-compose.prod.yml and docker-compose.dev.yml with postgresql 18 [...] Use alpine linux in Dockerfile with specified version since I am using podman in linux. After that Configure drizzle, tailwind latest, prettier and prettier tailwind, and strict typescript configs by checking the docs at their website [...] Let me fill the password for DB of both enviromnents and then you can build the container, check for any issues, solve them and up the containers.
2. Schema (separate session). Claude Code suggested it, and I made tweaks to the suggested schema:

   > suggest the db schema in schema.ts

   Then:

   > UPPERCASE enums please

3. Scoping security work:
   > built app/(auth)/login/page.tsx and limit on repeated login attempts.
4. Fanning out one slice across agents:
   > next create admin routes and admin pages at app/admin/* ... have a dashboardsidebar ... no need for dashboardheader
5. The last large change:
   > Refactor time based on my tastes: folder structure inside src/ should become app/ components/ db/ lib/ repositories/ schemas/(for zod) services/ and worker/ so import here and there ... in src/app/ it should be (auth)/ (dash)/ admin/ api/ and other next.js files. install radix ui, select a light theme, remove any dark theme settings, icon library lucide-react. there is also usage of OOPs but most JS/TS devs prefer functional programming so change them. Move unit tests to a new folder ./tests/unit while the folder structure of src and test should mirror so its easy to navigate through, pass all linting errors as well as warnings and finally define #/* for ./tests/* and make use of aliases for imports

## Where Claude Code was wrong

| What went wrong                                                                                                                                   | How it was found                              | Fix                                                                            |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------ |
| Replaced the working Tailwind Turbopack loader with a PostCSS setup                                                                               | I noticed it during the run                   | Restored the loader and removed the PostCSS packages                           |
| Relied on `name:` in the Compose override files. `podman-compose` ignored it, so development and production would have shared one database volume | Container names after the first start         | Pass `-p` in every script, recreate the empty volumes                          |
| `drizzle-kit` loaded `.env`, so migrations aimed at production settings                                                                           | The migration tried port 5432 instead of 5433 | `DOTENV_CONFIG_PATH=/dev/null` in the `db:*` scripts                           |
| The rollback test failed on the first insert, so it proved nothing                                                                                | Claude reviewed its own test                  | Fail the last step instead, and confirm the test fails without the transaction |
| A lost server reply replaced the order form and lost the idempotency key, so sending again could create a second order                            | A prover agent read the code                  | Keep the form and key on failure, reproduced and checked in the browser        |
| `/orders/new` had no session check, because the lead's brief called it a static page                                                              | Review during proving                         | Check the session before showing the form                                      |
| `app` and `worker` built the same image at once, stalling for about 13 minutes                                                                    | The run took far too long                     | Build once, cache downloaded packages                                          |
| `docker:dev:deps` kept the old Next.js cache, so the app logged "module not found" after a package change                                         | Reading container logs after a browser check  | Clear the cache volume too                                                     |

## Changed by hand

- Started the new project.
- Corrected configuration that Claude Code got wrong.
- Filled in database passwords, ran commands, and made some of the commits.

## Time per phase

Wall clock on 28 and 29 November 2026 (UTC+5), taken from session and commit timestamps. It includes waiting for builds and agents.

| Phase                                                   | From  | To    | Minutes |
| ------------------------------------------------------- | ----- | ----- | ------- |
| Reading and questioning the brief                       | 20:24 | 20:32 | 8       |
| Setup: containers, database, tooling, schema            | 20:32 | 21:09 | 37      |
| Seed, state machine, order creation                     | 21:09 | 21:29 | 20      |
| Login route, login page, attempt limit                  | 21:29 | 21:47 | 18      |
| Admin pages and API routes                              | 21:47 | 21:58 | 11      |
| Committing in parts                                     | 21:58 | 22:10 | 12      |
| Provider interface and worker                           | 22:10 | 22:31 | 21      |
| Customer pages                                          | 22:31 | 22:51 | 20      |
| Documents and README                                    | 22:51 | 22:57 | 6       |
| Folder refactor and page redesign                       | 22:57 | 23:10 | 13      |
| Browser checks and fixes                                | 23:10 | 23:35 | 25      |
| File naming, types, one Compose and env file, documents | 23:35 | 23:53 | 18      |
| Sign out and home page                                  | 00:02 | 00:04 | 2       |
| **Total**                                               |       |       | **211** |

The demo video is not included.
