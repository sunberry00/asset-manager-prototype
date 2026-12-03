# asset-manager-prototype

[![Verify](https://github.com/sunberry00/asset-manager-prototype/actions/workflows/verify.yml/badge.svg)](https://github.com/sunberry00/asset-manager-prototype/actions/workflows/verify.yml)
[![CodeQL](https://github.com/sunberry00/asset-manager-prototype/actions/workflows/scan-codeql.yml/badge.svg)](https://github.com/sunberry00/asset-manager-prototype/actions/workflows/scan-codeql.yml)
[![OpenSSF Scorecard](https://api.securityscorecards.dev/projects/github.com/sunberry00/asset-manager-prototype/badge)](https://securityscorecards.dev/viewer/?uri=github.com/sunberry00/asset-manager-prototype)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](./LICENSE)

# Asset manager for IMI

Atlas keeps the IT assets of the IMI and answers two questions quickly: which systems a vulnerability affects, and whom to inform in case of an outage. Assets are entered in the Form Importer. The Query View finds a component by name or version, for example PHP 8.4, and follows the relations up to the affected services and procedures, with their contacts.

## Asset model

Every asset belongs to one of four levels. Relations are n:m and only connect neighbouring levels, so a query can walk from a component up to everything that depends on it.

| Level       | Examples                                       |
| ----------- | ---------------------------------------------- |
| `hardware`  | virtual machines, servers                      |
| `software`  | Apache HTTP Server 2.4, PHP 8.4, REDCap        |
| `service`   | data management for studies                    |
| `procedure` | study data capture, backup and restore of data |

An asset has a name, an optional description and these attributes:

- **Contacts:** a main contact, the person with overall responsibility and a support contact are required. Further contacts carry a role, for example data protection officer. For software assets the policy also asks for Product Owner, Architekt, Entwicklung, Security and Regulatory, besides Owner and Support, which are the overall responsible and the support contact. The Form Importer suggests these roles, names the missing ones and adds them with "Add policy roles". A missing role is a warning, not an error.
- **Risk assessment:** free text on what an outage or a vulnerability means.
- **Location:** optional, where the asset runs or stands, for example a server room, a data centre or a cloud region.
- **Lifecycle:** the phase Planung, Beschaffung/Entwicklung, Betrieb, Wartung or Außerbetriebnahme. Assets without one count as in operation. The Query View still finds decommissioned assets, but never lists them as affected, and does not follow relations through them.
- **Last review:** the date of the last review. The policy requires one at least once a year: the Form Importer records today with "Reviewed today", and both views mark assets whose last review is more than a year ago, or that were never reviewed.
- **Criticality:** the importance for operation, research or patient care, from Tier 1 (geschäftskritisch) to Tier 3. The Query View shows it for every affected asset.
- **Operating concept:** backup, disaster recovery and a link to the full concept. Required for business-critical software, that is software in Tier 1, which includes software without a tier. The Query View shows the disaster recovery and the link when an asset has them.
- **Regulatorik:** a level per regulatory area: MDR, Datenschutz, Security, AI-Act, GCP, In Verkehrbringung, Lizenz, Verträge, Sonstige Normen and Erfindungsmeldung.
- **Schutzbedarf:** a class (normal, hoch, sehr hoch) per protection goal: Vertraulichkeit, Integrität, Verfügbarkeit and, where it applies, Authentizität. The overall protection requirement is the highest class of all goals (maximum principle). The Query View shows it for every affected asset.

Criticality, Regulatorik and Schutzbedarf start at the highest risk, so a missing assessment never looks harmless. For Regulatorik and Schutzbedarf, choosing a lower level needs a comment that justifies it. The Form Importer and the API check the same rules.

Each asset is stored as a Markdown file: the attributes in the YAML frontmatter, the description as the body.

### Basis: IT asset management policy

The model follows the draft IMI policy "Policy - IT Asset Management" (version 0.1, not yet released). Its requirements and where the prototype stands:

| Policy requirement                                      | Status                                                                                                         |
| ------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| ID, name, type, owner                                   | done, the owner is the overall responsible contact                                                             |
| Compliance tags (NIS2, CRA, EU AI Act, MDR/IVDR, DSGVO) | done as Regulatorik, NIS2 only indirectly through Security (KRITIS)                                            |
| Schutzbedarf                                            | done                                                                                                           |
| Criticality, Tier 1 to 3                                | done                                                                                                           |
| Lifecycle status                                        | done                                                                                                           |
| Location                                                | done                                                                                                           |
| Review at least once a year                             | done, no reminder is sent                                                                                      |
| Asset types hardware, software, data, service, cloud    | [#43](https://github.com/sunberry00/asset-manager-prototype/issues/43), the prototype has no data or cloud yet |
| Roles of software assets                                | done, missing roles are a warning                                                                              |
| Backup and disaster recovery for critical assets        | done                                                                                                           |

## Stack

bun workspaces monorepo, Vue 3 + TypeScript (Vite), Vitest with coverage, ESLint (flat) + Prettier, lefthook with shared hooks from aktin-github-scripts, and a hardened GitHub Actions pipeline (CI, CodeQL, Scorecard, dependency review).

## Getting started

Prerequisites: [bun](https://bun.sh) on PATH (the version is pinned in `.bun-version`). The shared git hooks need `python3`, `gitleaks`, `actionlint`, `hadolint` and `shellcheck` on PATH. A missing tool fails the commit. actionlint, hadolint and shellcheck are only called when a workflow file, Dockerfile or shell script is staged.

```sh
bun install        # deps + git hooks
bun run dev        # start the web app (apps/web)
bun run test       # unit tests with coverage
bun run typecheck  # vue-tsc
bun run lint       # eslint
bun run format     # prettier
bun run build      # production build
```

The coverage report lands in `apps/web/coverage/index.html`.

Commits must follow [Conventional Commits](https://www.conventionalcommits.org), enforced by the commit-msg hook:

```
<type>(<optional scope>): <subject>
```

Allowed types are `build chore ci docs feat fix perf refactor revert style test`, the subject starts lowercase and has no trailing period, every line of the message stays at most 100 characters.

## Repository settings

The repository was created with `new-repo.sh` from [aktin-github-scripts](https://github.com/aktin/aktin-github-scripts) which also applied the settings profile `prototype.json`. To apply it again, run from the root of aktin-github-scripts:

```sh
repo-settings/apply.sh sunberry00/asset-manager-prototype repo-settings/prototype.json
```

GitHub asks the code owners in `.github/CODEOWNERS` for a review of every pull request into `main`. The merge does not wait for it.

## How the infra works

| Component                  | What it does                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| bun monorepo               | `apps/*` + `packages/*`, one lockfile, shared tooling at the root                                                                                                                                                                                                                                                                                                                                                                                |
| ESLint (flat) + Prettier   | ESLint owns correctness, Prettier owns formatting                                                                                                                                                                                                                                                                                                                                                                                                |
| Vitest + coverage          | Unit tests with a coverage report                                                                                                                                                                                                                                                                                                                                                                                                                |
| Pinned bun                 | Runtime version fixed in `.bun-version`                                                                                                                                                                                                                                                                                                                                                                                                          |
| lefthook                   | All hooks come from [aktin-github-scripts](https://github.com/aktin/aktin-github-scripts#git-hooks), see `lefthook.yml`. pre-commit formats and lints staged files, scans for secrets with gitleaks, lints staged workflows, Dockerfiles and shell scripts and rejects data files and large files, commit-msg enforces Conventional Commits and rejects oversized commits, pre-push runs `bun run typecheck`, `bun run test` and `bun run build` |
| GitHub workflows and rules | Checks on pull requests, CodeQL, dependency review, Scorecard, Dependabot and the ruleset on `main`. Details in [.github/workflows/README.md](.github/workflows/README.md)                                                                                                                                                                                                                                                                       |

## Project structure

```
apps/web/                       Vue 3 + Vite app: Form Importer and Query View
apps/api/                       bun HTTP server: REST API, static web app, seed data
packages/core/                  asset model, Persistence interface, Import and Query
packages/markdown-persistence/  Persistence on Markdown files in a data directory
.github/workflows/              verify, CodeQL, dependency review, Scorecard, described in the README there
```

For local development run `bun run dev:api` (API on port 3000, data in `./data`) and `bun run dev` (web app, proxies `/api` to the API) in two terminals.

## Test runtime

Customers click through the prototype in a container. [`docker-compose.yml`](docker-compose.yml) runs one container that serves the API and the web app on port 3000 and keeps the assets as Markdown files in the named volume `atlas-data`. An empty volume is filled with the REDCap seed assets on the first start.

There is no authentication in this iteration. Anyone who reaches the port can read and change every asset, so the app must only be reachable from the internal network.

### Locally

Prerequisites: Docker with the compose plugin.

```sh
docker compose up -d --build   # build the image and start it
open http://localhost:3000     # or xdg-open
docker compose logs -f         # follow the logs
docker compose down            # stop and remove the container, the data stays
docker compose down -v         # stop and delete the data as well
```

### On the IMI test VM

The container binds to `127.0.0.1:3000` only and the existing reverse proxy on the VM forwards to it.

1. Copy `docker-compose.yml` to the VM, for example to `/opt/atlas/`.
2. Get the image with `docker compose pull`. Pin a version with `ATLAS_IMAGE=ghcr.io/sunberry00/asset-manager-prototype:<version>` in a `.env` file next to the compose file, see [Publishing an image](#publishing-an-image).
3. Start it with `docker compose up -d` and check `docker compose ps` shows the service as `healthy`.
4. Add a location to the reverse proxy that forwards to `http://127.0.0.1:3000` and allows only the internal network, for nginx:

   ```nginx
   location / {
       allow 10.0.0.0/8;   # replace with the internal ranges
       deny all;
       proxy_pass http://127.0.0.1:3000;
       proxy_set_header Host $host;
       proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
       proxy_set_header X-Forwarded-Proto $scheme;
   }
   ```

To update, run `docker compose pull` (or `build`) and `docker compose up -d`; the data stays in the volume. To back it up, copy the Markdown files out of the container: `docker compose cp atlas:/data ./atlas-backup`.

### Where the data lives

The Markdown files of the assets outlive the container. Stopping, restarting, removing it with `docker compose down`, a reboot of the host and a new image all keep them. Only `docker compose down -v` or `docker volume rm atlas-data` delete them.

By default they live in the Docker volume `atlas-data`. It has a fixed name, so moving the compose file to another directory does not start with an empty one. To keep the files in a directory of the host instead, for example to back them up with the rest of the VM or to read them directly, set `ATLAS_DATA`. The container runs as uid 1000, so that user must own the directory:

```sh
sudo mkdir -p /opt/atlas/data && sudo chown 1000:1000 /opt/atlas/data
echo "ATLAS_DATA=/opt/atlas/data" >> .env
docker compose up -d
```

Without compose, always mount the data: `docker run -v atlas-data:/data ...`. Without `-v` Docker keeps the files in an anonymous volume, which `docker run --rm` deletes together with the container.

The compose file reads these optional variables, for example from a `.env` file next to it:

| Variable      | Default                                             | Purpose                                              |
| ------------- | --------------------------------------------------- | ---------------------------------------------------- |
| `ATLAS_IMAGE` | `ghcr.io/sunberry00/asset-manager-prototype:latest` | image to run                                         |
| `ATLAS_BIND`  | `127.0.0.1`                                         | host address, `0.0.0.0` exposes it                   |
| `ATLAS_PORT`  | `3000`                                              | host port                                            |
| `ATLAS_DATA`  | `atlas-data`                                        | volume name or host directory for the Markdown files |

## Publishing an image

There are no GitHub releases, only versioned images. Pushing a tag `v<major>.<minor>.<patch>` on `main` starts `release.yml`. It runs the same checks as `verify.yml`, builds the image with `scripts/build-image.sh` and pushes it to GHCR as `ghcr.io/sunberry00/asset-manager-prototype:<version>` and `:latest`, with an SBOM and attestations of build provenance and the SBOM.

```sh
git switch main && git pull
git tag -s v0.1.0 -m "v0.1.0"
git push origin v0.1.0
```

Check the provenance of a pulled image as below. The attestations are signed by the shared workflow in aktin-github-scripts, not by a workflow of this repository, so the check needs `--signer-workflow`. Add `--predicate-type https://cyclonedx.org/bom` to check the SBOM attestation.

```sh
gh attestation verify oci://ghcr.io/sunberry00/asset-manager-prototype:<version> \
  --owner sunberry00 \
  --signer-workflow aktin/aktin-github-scripts/.github/workflows/build-publish-image.yml
```

## License

Apache-2.0. See [LICENSE](./LICENSE) and [NOTICE](./NOTICE).
