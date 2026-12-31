import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parse } from 'yaml'

test('Pages checks the examples before upload and limits deployment to main', () => {
  const workflow = parse(readFileSync('.github/workflows/pages.yml', 'utf8'))
  const { build, deploy } = workflow.jobs
  assert.deepEqual(workflow.on, { push: { branches: ['main'] }, pull_request: null, workflow_dispatch: null })
  assert.deepEqual(build.permissions, { contents: 'read', pages: 'read' })
  const steps = build.steps
  const action = name => steps.find(step => step.uses?.startsWith('actions/' + name + '@'))
  const runs = steps.filter(step => step.run)
  assert.deepEqual(runs.map(step => step.run), ['npm ci', 'npm run test:examples', 'npm run build:pages'])
  const upload = action('upload-pages-artifact')
  const config = action('configure-pages')
  assert.ok(steps.indexOf(config) < steps.indexOf(runs[2]) && steps.indexOf(runs[2]) < steps.indexOf(upload))
  assert.equal(runs[2].env.PAGES_BASE_PATH, '${{ steps.' + config.id + '.outputs.base_path }}')
  assert.equal(upload.with.path, '.work/pages')
  for (const step of [config, upload, deploy]) {
    assert.equal(step.if, "github.event_name != 'pull_request' && github.ref == 'refs/heads/main'")
  }
  assert.equal(deploy.needs, 'build')
  assert.deepEqual(deploy.permissions, { pages: 'write', 'id-token': 'write' })
  assert.equal(deploy.environment.name, 'github-pages')
  assert.match(deploy.steps[0].uses, /^actions\/deploy-pages@[0-9a-f]{40}$/)
})
