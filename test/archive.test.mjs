import assert from 'node:assert/strict'
import test from 'node:test'
import { zipSync } from 'fflate'
import {
  MAX_ARCHIVE_RESOURCES,
  createSkillZip,
  decodeArchiveBase64,
  encodeArchiveBase64,
  readSkillArchive,
} from '../lib/archive.js'

const source = '---\nname: demo-skill\ndescription: Demo package.\n---\n# Demo\n\nRead references/guide.md.\n'

test('directory packages and flat Markdown round-trip with resources intact', () => {
  const guide = Buffer.from('# Guide\n\nUse the checklist.\n', 'utf8')
  const bundle = createSkillZip([
    { path: 'demo-skill/SKILL.md', data: Buffer.from(source, 'utf8') },
    { path: 'demo-skill/references/guide.md', data: guide },
    { path: 'demo-skill/bin/data.bin', data: Buffer.from([0, 255, 1, 2]) },
  ])
  const parsedBundle = readSkillArchive(bundle)
  assert.equal(parsedBundle.format, 'bundle')
  assert.equal(parsedBundle.name, 'demo-skill')
  assert.equal(parsedBundle.content, source)
  assert.deepEqual(parsedBundle.resources.map(entry => entry.path), ['references/guide.md', 'bin/data.bin'])
  assert.deepEqual(parsedBundle.resources.find(entry => entry.path === 'bin/data.bin').data, Buffer.from([0, 255, 1, 2]))
  assert.equal(parsedBundle.totalBytes, Buffer.byteLength(source) + guide.length + 4)

  const flat = createSkillZip([{ path: 'flat-skill.md', data: Buffer.from(source.replace('demo-skill', 'flat-skill'), 'utf8') }])
  const parsedFlat = readSkillArchive(flat)
  assert.equal(parsedFlat.format, 'flat')
  assert.equal(parsedFlat.name, 'flat-skill')
  assert.deepEqual(parsedFlat.resources, [])
})

test('packages with SKILL.md at the archive root are accepted and macOS metadata is ignored', () => {
  const archive = zipSync({
    'SKILL.md': Buffer.from(source, 'utf8'),
    'notes.md': Buffer.from('notes', 'utf8'),
    '__MACOSX/._SKILL.md': Buffer.from('junk', 'utf8'),
    '.DS_Store': Buffer.from('junk', 'utf8'),
  })
  const parsed = readSkillArchive(archive)
  assert.equal(parsed.format, 'bundle')
  assert.deepEqual(parsed.resources.map(entry => entry.path), ['notes.md'])
})

test('ambiguous, empty, invalid, and path-traversing archives are rejected before import', () => {
  assert.throws(() => readSkillArchive(zipSync({})), error => error.code === 'missing_skill')
  assert.throws(() => readSkillArchive(zipSync({
    'first/SKILL.md': Buffer.from(source, 'utf8'),
    'second/SKILL.md': Buffer.from(source.replace('demo-skill', 'second'), 'utf8'),
  })), error => error.code === 'ambiguous_archive')
  assert.throws(() => readSkillArchive(zipSync({
    'demo/SKILL.md': Buffer.from(source, 'utf8'),
    'outside.txt': Buffer.from('not part of this package', 'utf8'),
  })), error => error.code === 'ambiguous_archive')
  assert.throws(() => readSkillArchive(zipSync({
    '../outside.md': Buffer.from(source, 'utf8'),
  })), error => error.code === 'invalid_archive_path')
  assert.throws(() => readSkillArchive(zipSync({
    'SKILL.md': Buffer.from('---\nname: Broken Name\ndescription: Broken.\n---\n', 'utf8'),
  })), error => error.code === 'invalid_name')
  assert.throws(() => readSkillArchive(Buffer.from('not a zip file', 'utf8')), error => error.code === 'invalid_archive')
})

test('archive limits guard file count, expansion size, and base64 input', () => {
  const tooMany = {}
  for (let index = 0; index <= MAX_ARCHIVE_RESOURCES; index += 1) {
    tooMany[`many/file-${index}.txt`] = Buffer.from('x', 'utf8')
  }
  tooMany['many/SKILL.md'] = Buffer.from(source, 'utf8')
  assert.throws(() => readSkillArchive(zipSync(tooMany)), error => error.code === 'archive_too_many_files')

  const expanded = zipSync({
    'SKILL.md': new Uint8Array(21 * 1024 * 1024),
  })
  assert.throws(() => readSkillArchive(expanded), error => error.code === 'archive_too_large')

  const encoded = encodeArchiveBase64(Buffer.from('zip'))
  assert.equal(encoded, 'emlw')
  assert.equal(decodeArchiveBase64(encoded).toString('utf8'), 'zip')
  for (const invalid of ['', 'not base64!', 'A', 'AAAA====']) {
    assert.throws(() => decodeArchiveBase64(invalid), error => error.code === 'invalid_archive' || error.code === 'archive_too_large')
  }
})

test('export validates duplicate paths and case-colliding names', () => {
  const skill = Buffer.from(source, 'utf8')
  assert.throws(() => createSkillZip([
    { path: 'demo/SKILL.md', data: skill },
    { path: 'demo/Notes.md', data: Buffer.from('one') },
    { path: 'demo/notes.md', data: Buffer.from('two') },
  ]), error => error.code === 'duplicate_archive_path')
  assert.throws(() => createSkillZip([
    { path: 'demo/SKILL.md', data: skill },
    { path: 'demo/references', data: Buffer.from('a file') },
    { path: 'demo/references/guide.md', data: Buffer.from('a child') },
  ]), error => error.code === 'duplicate_archive_path')
})
