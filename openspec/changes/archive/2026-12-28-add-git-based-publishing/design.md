# Design

## Context

The CLI currently treats its second positional argument as a directory. Discovery merges sources, attaches a matching cover and sorts album files by filename. A localized module can have one dictionary across all roots. Ingestion must work against those conventions from the installed package without a checkout of the framework.

## Goals / Non-Goals

- Give local authors and a GitHub runner the same file-based ingestion operation. Keep the fetch method on each image and trust decisions in the receiving repository.
- Support creation of one named item at a time. Keep edits, deletion, executable payloads, arbitrary files, remote template installation and new servers out of scope.
- Use `gh` for dispatch. No publishing client, automatic upload selection, public write endpoint or runtime image proxy is required.

## Decisions

### 1. Separate site policy from the request

The following policy permits submissions to a site's existing `src/[gallery]/` collection. The keys under `ingest.modules` identify approved destinations. Each source must already belong to the declared site sources. The site chooses allowed fields and any image access.

```yaml
ingest:
  modules:
    gallery:
      source: src
      fields: [title, body, alt, order]
  assets:
    sources: [embed, github-release, url]
    allowedHosts: [storage.example.com]
    maxSizeMB: 20
    formats: [webp, jpg, png]
```

Accept `ingest` alongside the site's other declarations, including `loading`. Validate it offline. Omission leaves normal sites unchanged and enables no submissions. Omitted asset settings permit text-only ingestion. For images require an explicit source list, positive per-image limit in decimal MB and supported formats. Require exact hostnames when enabling `url`. Keep the policy out of visitor output.

An unlocalized site can accept the following JSON shape. The image data and locations are illustrative. Tests use actual small image fixtures and simulated providers.

```json
{
  "module": "gallery",
  "id": "clock-tower",
  "data": { "order": 50, "title": "Clock Tower", "alt": "Clock above the arch" },
  "images": [
    { "source": "embed", "base64": "<encoded WebP bytes>" },
    { "source": "github-release", "assetId": 12345678 },
    { "source": "url", "url": "https://storage.example.com/tower.png?signature=example" }
  ]
}
```

Accept version 1 when omitted or explicit. Reject unsupported versions and unexpected fields. Keep `data.order` optional and apply the collection ordering rules. For sites with localization enabled, supply translated fields once per declared locale under `text` and keep common numeric order in `data`. Use `"data": {}` if all fields are localized and the item is unranked. The following is a complete text-only input for an English and French site.

```json
{
  "version": 1,
  "module": "gallery",
  "id": "clock-tower",
  "data": { "order": 50 },
  "text": {
    "en": { "title": "Clock Tower", "body": "Meet at the entrance." },
    "fr": { "title": "Tour de l’horloge", "body": "Rendez-vous à l’entrée." }
  }
}
```

Require matching sets of permitted string fields in all locales. Reject overlap between `data` and `text`, unknown languages and missing translations. Keep unlocalized strings literal. For localized sites use deterministic per-item dictionary keys and escape literal braces using the existing translator's rules. Reuse the module's dictionary wherever it already lives, or create one alongside the new record. Use YAML serialization and preserve unrelated entries. Do not infer map positions, itinerary prose or other site-specific data.

### 2. Prepare a complete candidate locally

`zstro ingest payload.json` resolves its JSON input from the invoking directory and uses that directory as the site root. Use the same validated site inventory as `inspect`, including records from other roots and image-only items. Validate the whole request and all descriptors before any retrieval. Require a lowercase item slug, reject reserved or aliased names, symlinks, traversal, ambiguous targets and collisions. Derive every output filename from the approved collection, item ID, validated image type and array position.

Use private temporary storage outside the discovered sources. Acquire and validate all bytes there before installing anything. Compare a replay against the full existing record, related dictionary entries and ordered media. Identical content succeeds without writes. Reject partial matches and conflicting data. Validate the staged site and recheck destinations before applying a bounded set of files. Use exclusive creation for new files, preserve the original dictionary for rollback and restore changes on failure. Clean up temporary data on either outcome. A multi-file update requires rollback on errors. Git supplies the publication boundary.

### 3. Allow exactly three image descriptors

| Source | Accepted value | Acquisition |
| --- | --- | --- |
| `embed` | `base64` | Strictly decode the supplied bytes with size checks before allocation. |
| `github-release` | `assetId` | Fetch a positive integer asset ID from the trusted current repository using the [release asset API](https://docs.github.com/en/rest/releases/assets#get-a-release-asset). |
| `url` | `url` | Fetch a temporary HTTPS URL on a site-approved public host. |

Reject mixed or additional descriptor fields. For private releases, take repository identity and read credentials from the trusted execution context. Document local environment setup and the workflow's repository context. Keep credentials on the provider API request only. Handle the provider's direct binary or documented redirect response separately, checking the HTTPS download destination and dropping authorization on a different origin.

For third-party URLs use HTTPS on the standard port, no embedded credentials and no redirects. Match the normalized hostname exactly. Reject loopback, private, link-local and other non-public destinations, including IPv6 and mixed DNS answers. Bind the request to a checked address while preserving TLS host verification. Never attach GitHub credentials. See [OWASP guidance for server-side requests](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html).

Apply timeouts and streaming limits to downloads, including responses without a length. Bound decoded image dimensions and validate the actual image with a maintained decoder. Accept only enabled raster types, normalize JPEG to `jpg` and ignore supplied filenames. An HTML error page or active document cannot become an image. Keep the descriptor and URL out of output files and diagnostics. Refer to failed images by position and reason.

The first validated image becomes `clock-tower.webp` in this example. Write subsequent images as `clock-tower/01.jpg` and `clock-tower/02.png`, padding all album numbers to the same width for longer lists. Discovery then preserves payload order. A failed last image discards the entire candidate. A successful build depends only on local media.

### 4. Install the workflow explicitly

Ship the workflow template in the published package. From the site root `npx zstro gitops-install` creates `.github/workflows/zstro-ingest.yml` without contacting GitHub. Check the path for symlinks, leave identical bytes alone and report a conflict for any different file. The owner reviews the workflow, configures policy, branch permissions and deployment, and commits it to the default branch. Keep Zstro's own workflows untouched.

An authorized sender can dispatch from outside the checkout using the [GitHub CLI file input](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow).

```sh
gh workflow run zstro-ingest.yml --repo owner/site -F payload=@payload.json
```

Use `workflow_dispatch` with one required string input named `payload`. GitHub limits [combined workflow inputs](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_dispatch) to 65,535 characters. Use asset references when inline data would exceed that budget. Treat dispatch input as visible to the workflow. Prefer release IDs for sensitive media, use short-lived read-only URLs only in trusted contexts, and never include long-lived credentials.

Read `inputs.payload` from the [runner event file](https://docs.github.com/en/actions/reference/workflows-and-actions/variables) as data. Write the string to a private temporary `payload.json` outside the checkout, invoke the pinned site-local `zstro ingest` with that path and always clean up. Never interpolate user data into shell source, print the event, cache it or include it in artifacts. Redact sensitive values following [GitHub's workflow guidance](https://docs.github.com/en/actions/reference/security/secure-use).

### 5. Separate accepted content from a successful deployment

Use a clean checkout of the trusted target branch and locked dependencies. Restrict the dispatch ref and deployment policy to owner-controlled values. Keep ingestion and builds read-only toward GitHub. Verify the exact allowed source diff, `inspect --json`, `check --json` and a clean production build. Give only the acceptance step or job the ability to update the configured branch. Bind the built artifact to the reviewed source tree and commit. Require a normal fast-forward and fail on concurrent changes or branch protection. Do not force an update.

Report dispatch, rejection, accepted revision and deployment confirmation separately. A missing deployment adapter leaves the revision accepted and awaiting deployment. Serialize production handoffs, check the current tip before deploying and prevent older runs from replacing newer releases. If deployment fails, retry the deployment stage from the same accepted revision using its artifact or a clean rebuild. Skip ingestion entirely. This works after link expiry. Before acceptance a failed or expired URL needs a fresh submission.

## Risks / Trade-offs

- **Sensitive URLs can outlive a job.** Keep access short-lived, avoid raw payload logging and document the provider's handling of workflow inputs. Only intentionally publishable images belong in a public build.
- **Multiple writers can race.** Recheck the approved source diff and branch tip. Verify conflict handling with a disposable local Git remote.
- **Private repositories have different release rules.** Keep deploy credentials and integration site-owned. An installation or dispatch alone provides no evidence that a site went live.

## Migration Plan

Start with a local text-only fixture, then enable only the image sources required by the site. Test the installed workflow with synthetic events and a recording deployer. To disable automation remove the downstream workflow and revoke its access. Remove the policy to close ingestion. Existing records and images continue to build. Restore a previous release through the site's own deployment process if necessary.
