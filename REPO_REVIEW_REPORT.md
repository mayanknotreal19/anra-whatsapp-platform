# Repository review report

**Public-release decision: NO-GO.** Personal data and a reusable demo password remain in historical commits. The current tree has been sanitised, but deleting it from current files does not remove it from history. Obtain the owner's decision before making the existing repository public. A fresh repository with one reviewed clean commit is an option; do not rewrite this repository's history without approval. Rotate the old demo password if it was used anywhere outside local demonstrations.

## Secret and personal-data checks

- Gitleaks 8.30.1, official release checksum verified, scanned all reachable Git history. One `generic-api-key` finding in `.env.example`, commit `5a9f6d9`, is an example `TOKEN_ENCRYPTION_KEY` placeholder, not confirmed as a real credential. Review any past use before deciding whether rotation is needed.
- A historical personal handoff number appears in `apps/web/app/settings/page.tsx`, commit `5a9f6d9`. The working-tree default is now empty and the placeholder is non-personal.
- Historical demo login credentials occur in `.env.example`, `DEMO.md`, and `apps/api/prisma/seed.ts`, commit `5a9f6d9`; seed changes are also present in commit `c42f9ab`. The current seed reads a locally generated environment variable and documentation no longer contains a fixed demo password. Treat the historic password as compromised if it was reused.
- Deployment-specific hostnames appear in historical `apps/web/app/layout.tsx` commits `c42f9ab` and `0f23979`, and `LIVE_SETUP.md` commit `4f23383`. Current setup examples use reserved example domains.
- All six existing commits use a personal author email, masked here as `m***@mastersunion.org`: `5a9f6d9`, `c42f9ab`, `b3697e3`, `0f23979`, `a3f03a8`, `4f23383`. The full address remains in Git metadata. Choose an owner-approved non-personal author identity for a new clean repository.
- Gitleaks working-tree scan found local `.env` and generated Next.js cache/build files. These are ignored and excluded from the review archive; they should remain private. The example key was placeholder-like and has been removed from the current example file. No values are reproduced here.
- Historical local PostgreSQL and Redis URL patterns occur in `.env.example` and `docker-compose.yml` (`5a9f6d9`), local-only tests (`5a9f6d9`, `c42f9ab`), `README.md` (`5a9f6d9`, `c42f9ab`) and Meta signup test configuration (`a3f03a8`). The inspected values are local/test examples; no production connection was identified. Historical tunnel examples use placeholder addresses. This is not proof that no other sensitive value exists.
- Git tracked-file checks found `.env.example` but no committed `.env`, private key, database dump or `anra-secrets.txt` filename. `.gitignore` excludes environment files, secrets, keys, dependencies, builds and common database dumps. Pattern scanning cannot prove that every possible secret or personal identifier has been found.
- Test fixtures use synthetic addresses, numbers, IDs and credentials to test validation; they are not production accounts. Personal or deployment-specific values should not be added to test fixtures.

## Licenses and asset provenance

- The requested all-rights-reserved LICENSE is present. It is a proposed owner statement, not legal advice.
- `THIRD_PARTY_LICENSES.md` inventories 679 package/version entries from the lockfile and installed metadata. Fourteen declarations include LGPL, all in Sharp/libvips platform packages; no standalone GPL or AGPL declarations were found. Legal review must determine distribution obligations, including which optional packages ship. The inventory is not a substitute for full license notices.
- Image and font inventory: `apps/web/app/icon.svg` is the only tracked image/font file, an Anra-style SVG mark in the project. No font binaries are tracked; CSS uses Georgia and inherited/system fonts. The Meta JavaScript SDK is loaded from Meta for guided signup and is a third-party runtime dependency.
- The current tree contains no other tracked image or font assets and no `C:\design-reference` asset paths. Source inspection cannot conclusively prove authorship or licensing of every code or text fragment, or establish the provenance of historical content. Owner verification is still needed.

## Documentation and checks

- Added manager-facing README, architecture, status, contribution, security, license and local setup guidance. `.env.example` contains placeholders, not a fixed demo password.
- Lint, typecheck, production build and 94 local/mock tests passed. Tests were rerun after the phone fixtures were sanitised. The test suite forces test database and Redis endpoints to local placeholders; no Railway database was used.
- `npm audit --omit=dev` reported four high-severity production dependency advisories involving `prisma`, `@prisma/config`, `effect` and `deepmerge-ts`. npm identifies a Prisma 7 major upgrade as the available fix. This requires a separately reviewed migration and testing; no forced upgrade was made. Dockerfiles now use `npm ci` and the lockfile instead of resolving an unlocked dependency tree.
- An isolated local clone was created outside the repository, then the staged, uncommitted review snapshot was overlaid because the changes were not committed. The README setup script and documented optional alternate ports were used. Both Docker images were rebuilt from the lockfile; web and API health returned HTTP 200 and the generated demo login succeeded. This tests the review snapshot, not a separately published commit. Temporary local Compose containers were stopped; the isolated test volume remains local.
- The review ZIP was generated with `git archive` from the staged tree, excluding Git history, local environment files, dependencies and build output. A redacted Gitleaks scan of the extracted archive found no matches. The archive has no Git history and is suitable for the manager's private review, subject to the provenance and dependency caveats above.
- Live Meta onboarding, real incoming messages, real outbound delivery, automatic AI delivery, live campaigns and WhatsApp handoff alerts are not verified or are unfinished. No Meta or Railway changes were made during this review.

## Decisions before public release

1. Decide whether to create a fresh repository with a single clean commit and a non-personal author, or keep the existing repository private. Do not rewrite existing history without approval.
2. Decide whether historic demo credentials or any example values were ever reused, and rotate any reused credentials.
3. Resolve or formally assess the four high-severity dependency advisories, review Sharp/libvips licensing, dependency notices, asset provenance, a private vulnerability-reporting contact and a fresh security scan.
