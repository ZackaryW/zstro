import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parse } from 'yaml'

const workflow = name => parse(readFileSync('.github/workflows/' + name + '.yml', 'utf8'))
const pages = workflow('pages')
const tags = workflow('release')

test('only new releases and deliberate main runs can build the project site', () => {
  assert.deepEqual(pages.on, {
    release: { types: ['published'] },
    workflow_dispatch: null,
    workflow_call: { inputs: { published_tag: { required: true, type: 'string' } } },
  })
  const { build, deploy } = pages.jobs
  assert.equal(build.if, "github.event_name == 'release' || " +
    "(github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main') || " +
    "(github.event_name == 'push' && github.ref_type == 'tag' && inputs.published_tag == github.ref_name)")
  assert.equal(pages.concurrency.group, 'zstro-pages')
  assert.deepEqual(build.permissions, { contents: 'read', pages: 'read' })
  assert.deepEqual(build.steps[0].with, { ref: '${{ github.sha }}', 'persist-credentials': false })
  assert.deepEqual(build.steps.map(step => step.run ?? step.uses.split('@')[0]), [
    'actions/checkout', 'actions/setup-node', 'npm ci', 'npm run capture:docs',
    'npm run test:examples', 'actions/configure-pages', 'npm run build:pages', 'actions/upload-pages-artifact',
  ])
  for (const step of build.steps) assert.ok(!step['continue-on-error'] && !step.if)
  const [config, bundle, upload] = build.steps.slice(-3)
  assert.equal(bundle.env.PAGES_BASE_PATH, '${{ steps.' + config.id + '.outputs.base_path }}')
  assert.equal(upload.with.path, '.work/pages')
  assert.equal(deploy.needs, 'build')
  assert.equal(deploy.if, undefined)
  assert.deepEqual(deploy.permissions, { pages: 'write', 'id-token': 'write' })
  assert.equal(deploy.environment.name, 'github-pages')
  assert.match(deploy.steps[0].uses, /^actions\/deploy-pages@[0-9a-f]{40}$/)
})

test('version tags use their own changelog and only a newly created release calls Pages', () => {
  assert.deepEqual(tags.on, { push: { tags: ['v[0-9]+.[0-9]+.[0-9]+*', '[0-9]+.[0-9]+.[0-9]+*'] } })
  const { release, pages: handoff } = tags.jobs
  assert.equal(release.if, 'github.event.created && !github.event.deleted')
  assert.deepEqual(release.permissions, { contents: 'write' })
  const [checkout, setup, existing, notes, publish] = release.steps
  assert.deepEqual(checkout.with, { ref: '${{ github.sha }}', 'persist-credentials': false })
  assert.equal(setup.with['node-version'], '24')
  assert.match(existing.run, /gh release view "\$GITHUB_REF_NAME"/)
  assert.equal(notes.if, "steps.existing.outputs.found != 'true'")
  assert.equal(publish.if, notes.if)
  assert.equal(notes.run, 'node scripts/release-notes.mjs "$GITHUB_REF_NAME" > "$RUNNER_TEMP/notes.md"')
  assert.equal(publish.env.GH_TOKEN, '${{ github.token }}')
  assert.match(publish.run, /gh release create "\$GITHUB_REF_NAME".*--verify-tag.*--notes-file "\$RUNNER_TEMP\/notes.md".*created=true/s)
  assert.match(publish.run, /--prerelease/)
  assert.equal(release.outputs.created, '${{ steps.publish.outputs.created }}')
  assert.equal(handoff.needs, 'release')
  assert.equal(handoff.if, "needs.release.outputs.created == 'true'")
  assert.equal(handoff.uses, './.github/workflows/pages.yml')
  assert.equal(handoff.with.published_tag, '${{ github.ref_name }}')
  assert.deepEqual(handoff.permissions, { contents: 'read', pages: 'write', 'id-token': 'write' })
})
