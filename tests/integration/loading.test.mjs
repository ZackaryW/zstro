import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { install, run } from '../support.mjs'

function project(t) {
  const root = install('loading')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const put = (name, text) => {
    const file = join(root, name)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, text)
  }
  const cli = join(root, 'node_modules/zstro/dist/cli.js')
  const zstro = (...args) => run(root, process.execPath, [cli, ...args])
  const dist = join(root, 'dist')
  const html = file => readFileSync(join(dist, file), 'utf8')
  return { root, cli, put, zstro, dist, html }
}

const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"></svg>'

test('standard and local views share image policy without requesting module resources', t => {
  const { put, zstro, dist, html } = project(t)
  for (const file of ['welcome/a', 'welcome/b', '[plants]/sprout', 'note/a']) put('src/' + file + '.svg', svg)
  put('src/mod_note/card.astro', '<img src={Astro.props.images[0]} loading={Astro.props.module.loading.images}/>')
  const site = 'version: 1\nsources: [src]\nmodules:\n  welcome: std/hero\n  plants: std/gallery\n'
  const hints = () => [...html('index.html').matchAll(/<img [^>]*loading="([^"]+)"/g)].map(match => match[1])
  put('zstro.yaml', site + '  note: {template: local, loading: {images: lazy}}\n')
  zstro('build')
  assert.deepEqual(hints(), ['eager', 'lazy', 'lazy', 'lazy', 'lazy'])
  put('zstro.yaml', site.replace('std/hero', '{template: std/hero, loading: {images: lazy}}') +
    '  note: local\nloading: {images: eager}\n')
  for (const command of ['check', 'inspect']) assert.ok(JSON.parse(zstro(command, '--json')).valid)
  zstro('build')
  assert.deepEqual(hints(), ['lazy', 'lazy', 'eager', 'eager', 'eager'])
  assert.ok(!readdirSync(dist).includes('_zstro'))
  assert.doesNotMatch(html('index.html'), /data-zstro-src|data-zstro-loader/)
})
