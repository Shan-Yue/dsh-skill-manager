import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import {
  createSkillContent,
  decodeId,
  encodeId,
  inspectBundle,
  listBundleResources,
  parseSkillText,
  renameSkillContent,
  scanRoot,
  updateSkillContent,
  validateSafeRelativePath,
} from '../lib/skills.js'

async function temporaryDirectory() {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-skill-manager-test-'))
  return {
    directory,
    cleanup: () => fs.rm(directory, { recursive: true, force: true }),
  }
}

test('new skills use the directory layout format and default invocation flags', () => {
  const content = createSkillContent({
    name: 'review-checklist',
    description: 'Review a change against a checklist.',
    whenToUse: 'When the user asks for a code review.',
    modelInvocable: true,
    userInvocable: true,
    body: '# Review\n\nCheck the diff.\n',
  })
  assert.match(content, /^---\nname: review-checklist\n/)
  assert.match(content, /disable-model-invocation: false/)
  assert.match(content, /user-invocable: true/)
  assert.ok(content.endsWith('# Review\n\nCheck the diff.\n'))
  const parsed = parseSkillText(content)
  assert.equal(parsed.ok, true)
  assert.equal(parsed.value.name, 'review-checklist')
  assert.equal(parsed.value.modelInvocable, true)
  assert.equal(parsed.value.userInvocable, true)
})

test('updates preserve unknown frontmatter, comments and the instruction body', () => {
  const original = [
    '---',
    'name: release-notes',
    'description: Draft release notes.',
    '# a comment the structured form does not own',
    'metadata:',
    '  owner: platform',
    'disable-model-invocation: false',
    'user-invocable: true',
    '---',
    '',
    'Read the changelog.',
    '',
  ].join('\n')
  const updated = updateSkillContent(original, {
    description: 'Draft and publish release notes.',
    whenToUse: 'Before a release.',
    modelInvocable: false,
    userInvocable: true,
    body: 'Read the changelog.\nKeep the summary short.\n',
  })
  assert.match(updated, /metadata:\n  owner: platform/)
  assert.match(updated, /# a comment the structured form does not own/)
  assert.match(updated, /description: Draft and publish release notes\./)
  assert.match(updated, /whenToUse: Before a release\./)
  assert.match(updated, /disable-model-invocation: true/)
  assert.match(updated, /user-invocable: true/)
  assert.ok(updated.endsWith('Read the changelog.\nKeep the summary short.\n'))
  assert.equal(updateSkillContent(updated, {
    description: 'Draft and publish release notes.',
    whenToUse: '',
    modelInvocable: true,
    userInvocable: true,
    body: 'Read the changelog.\n',
  }).includes('whenToUse:'), false)
})

test('existing frontmatter accepts DSH boolean spellings and rejects invalid ones', () => {
  const valid = parseSkillText('---\nname: sample\ndescription: Sample.\ndisable-model-invocation: YES\nuser-invocable: off\n---\nBody\n')
  assert.equal(valid.ok, true)
  assert.equal(valid.value.modelInvocable, false)
  assert.equal(valid.value.userInvocable, false)
  const invalid = parseSkillText('---\nname: sample\ndescription: Sample.\nuser-invocable: definitely\n---\nBody\n')
  assert.equal(invalid.ok, false)
  assert.equal(invalid.code, 'invalid_user_invocable')
})

test('invalid frontmatter is reported instead of silently disappearing', () => {
  assert.deepEqual(parseSkillText('no frontmatter'), { ok: false, code: 'missing_frontmatter' })
  assert.equal(parseSkillText('---\nname: [broken').code, 'unclosed_frontmatter')
  assert.equal(parseSkillText('---\nname: okay\ndescription: [unterminated\n---\n').code, 'yaml_invalid')
  assert.equal(parseSkillText('---\nname: Bad Name\ndescription: Nope\n---\n').code, 'invalid_name')
  assert.equal(parseSkillText('---\nname: valid-name\ndescription: Nope\nuser-invocable: sometimes\n---\n').code, 'invalid_user_invocable')
})

test('CRLF and trailing body newlines survive a structured edit', () => {
  const original = '---\r\nname: windows-skill\r\ndescription: Old.\r\n---\r\nBody line\r\n'
  const updated = updateSkillContent(original, {
    description: 'New.',
    whenToUse: '',
    modelInvocable: true,
    userInvocable: true,
    body: 'Body line\nSecond line\n',
  })
  assert.ok(updated.includes('---\r\n'))
  assert.ok(updated.endsWith('Body line\r\nSecond line\r\n'))
})

test('skill IDs round-trip both layouts and reject path escapes', () => {
  for (const rel of ['flat-skill.md', 'bundle-skill/SKILL.md']) {
    const id = encodeId(rel)
    assert.equal(decodeId(id), rel)
  }
  for (const invalid of ['../secret.md', 'x/../../SKILL.md', 'x\\..\\SKILL.md', 'x/y/SKILL.md', 'x.md/whatever']) {
    assert.equal(decodeId(encodeId(invalid)), null)
  }
  assert.equal(decodeId('not base64!'), null)
  assert.equal(decodeId(Buffer.from('../x.md').toString('base64url')), null)
})

test('scanRoot reads directory and flat skills, records invalid entries, and handles a missing root', async () => {
  const temporary = await temporaryDirectory()
  try {
    const missing = await scanRoot(path.join(temporary.directory, 'missing'))
    assert.deepEqual(missing, { exists: false, items: [] })

    const root = path.join(temporary.directory, 'skills')
    await fs.mkdir(path.join(root, 'bundle-skill'), { recursive: true })
    await fs.writeFile(path.join(root, 'bundle-skill', 'SKILL.md'), createSkillContent({
      name: 'bundle-skill', description: 'Bundle.', body: 'Bundle body\n',
    }))
    await fs.writeFile(path.join(root, 'flat-skill.md'), '---\nname: flat-skill\ndescription: Flat.\nwhenToUse: Sometimes.\n---\nFlat body\n')
    await fs.writeFile(path.join(root, 'broken-skill.md'), '---\nname: Broken Name\ndescription: Invalid.\n---\n')
    await fs.mkdir(path.join(root, 'ignored-empty'), { recursive: true })
    await fs.mkdir(path.join(root, '.system'), { recursive: true })
    await fs.writeFile(path.join(root, '.system', 'hidden.md'), '---\nname: hidden\ndescription: Hidden.\n---\n')

    const scanned = await scanRoot(root)
    assert.equal(scanned.exists, true)
    assert.deepEqual(scanned.items.map(entry => entry.displayName).sort(), ['broken-skill', 'bundle-skill', 'flat-skill'])
    const broken = scanned.items.find(entry => entry.displayName === 'broken-skill')
    assert.equal(broken.invalid, 'invalid_name')
    const bundle = scanned.items.find(entry => entry.name === 'bundle-skill')
    assert.equal(bundle.format, 'bundle')
    assert.equal(bundle.modelInvocable, true)
    assert.equal(bundle.userInvocable, true)
    assert.equal(scanned.items.find(entry => entry.name === 'flat-skill').whenToUse, 'Sometimes.')
  } finally {
    await temporary.cleanup()
  }
})

test('bundle inspection counts resources and avoids descending through symbolic links', async () => {
  const temporary = await temporaryDirectory()
  try {
    const bundle = path.join(temporary.directory, 'bundle')
    await fs.mkdir(path.join(bundle, 'references'), { recursive: true })
    await fs.writeFile(path.join(bundle, 'SKILL.md'), 'skill')
    await fs.writeFile(path.join(bundle, 'references', 'notes.md'), 'notes')
    const inspected = await inspectBundle(bundle)
    assert.equal(inspected.resourceCount, 1)
    assert.equal(inspected.symlinks, false)
    assert.equal(inspected.truncated, false)
    try {
      await fs.symlink(path.join(bundle, 'references', 'notes.md'), path.join(bundle, 'linked.md'))
    } catch (error) {
      if (error && (error.code === 'EPERM' || error.code === 'EACCES')) return
      throw error
    }
    const linked = await inspectBundle(bundle)
    assert.equal(linked.symlinks, true)
  } finally {
    await temporary.cleanup()
  }
})

test('renaming changes only the frontmatter name and preserves the rest of the skill', () => {
  const original = [
    '---',
    'name: old-name',
    'description: Keep this description.',
    '# a comment that must survive',
    'metadata:',
    '  owner: platform',
    'disable-model-invocation: false',
    '---',
    '',
    'Read `references/guide.md`.',
    '',
  ].join('\r\n')
  const renamed = renameSkillContent(original, 'new-name')
  assert.match(renamed, /name: new-name\r\n/)
  assert.match(renamed, /# a comment that must survive/)
  assert.match(renamed, /metadata:\r\n  owner: platform/)
  assert.ok(renamed.endsWith('Read `references/guide.md`.\r\n'))
  const parsed = parseSkillText(renamed)
  assert.equal(parsed.ok, true)
  assert.equal(parsed.value.name, 'new-name')
  assert.equal(parsed.value.description, 'Keep this description.')
  assert.throws(() => renameSkillContent(original, 'Bad Name'), error => error.code === 'invalid_name')
})

test('portable relative paths reject traversal, reserved device names, and Windows-invalid characters', () => {
  for (const pathName of ['reference.md', 'scripts/check.sh', '.env', 'docs/指南.md']) {
    assert.equal(validateSafeRelativePath(pathName), pathName)
  }
  for (const invalid of ['', '/root.md', 'a\\b.md', '../secret.md', 'a/../../b.md', 'a//b.md', 'CON', 'nul.txt', 'a:b.md', 'dir./file.md', ' trailing.txt']) {
    assert.throws(() => validateSafeRelativePath(invalid), error => error.code === 'invalid_resource_path')
  }
})

test('resource listing excludes the root SKILL.md, returns relative paths, and never follows links', async () => {
  const temporary = await temporaryDirectory()
  try {
    const bundle = path.join(temporary.directory, 'bundle')
    await fs.mkdir(path.join(bundle, 'scripts'), { recursive: true })
    await fs.writeFile(path.join(bundle, 'SKILL.md'), 'skill')
    await fs.writeFile(path.join(bundle, 'scripts', 'check.mjs'), 'console.log(1)\n')
    await fs.writeFile(path.join(bundle, 'notes.txt'), 'notes')
    const listed = await listBundleResources(bundle)
    assert.deepEqual(listed.resources.map(entry => entry.path), ['notes.txt', 'scripts/check.mjs'])
    assert.equal(listed.resources.find(entry => entry.path === 'scripts/check.mjs').size, 15)
    try {
      await fs.symlink(path.join(bundle, 'notes.txt'), path.join(bundle, 'linked.md'))
    } catch (error) {
      if (error && (error.code === 'EPERM' || error.code === 'EACCES')) return
      throw error
    }
    const linked = await listBundleResources(bundle)
    assert.equal(linked.symlinks, true)
    assert.equal(linked.resources.some(entry => entry.path === 'linked.md'), false)
  } finally {
    await temporary.cleanup()
  }
})
