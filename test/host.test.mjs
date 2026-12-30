import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { zipSync } from 'fflate'
import { SkillManagerService } from '../index.js'
import { createSkillZip, decodeArchiveBase64, encodeArchiveBase64, readSkillArchive } from '../lib/archive.js'

class MemoryVersionedFs {
  async resolve(target) {
    return { targetKey: target, displayPath: target }
  }

  async stat(target) {
    try {
      const info = await fs.stat(target.targetKey)
      if (!info.isFile()) return { type: 'directory', version: 'directory' }
      return { type: 'file', version: await versionOf(target.targetKey) }
    } catch (error) {
      if (error && error.code === 'ENOENT') return undefined
      throw error
    }
  }

  async writeText(target, content, expected) {
    let previous
    try { previous = await fs.readFile(target.targetKey, 'utf8') } catch (error) {
      if (!error || error.code !== 'ENOENT') throw error
    }
    if (expected?.kind === 'createIfAbsent' && previous !== undefined) {
      const error = new Error('already exists')
      error.code = 'FS_ALREADY_EXISTS'
      throw error
    }
    if (expected?.kind === 'replaceIfVersion') {
      if (previous === undefined) {
        const error = new Error('missing')
        error.code = 'ENOENT'
        throw error
      }
      if (version(previous) !== String(expected.version)) {
        const error = new Error('stale version')
        error.code = 'FS_STALE_VERSION'
        throw error
      }
    }
    await fs.mkdir(path.dirname(target.targetKey), { recursive: true })
    await fs.writeFile(target.targetKey, content, 'utf8')
    return { operation: previous === undefined ? 'create' : 'update', version: version(content) }
  }

  async deleteFile(target, expected) {
    const previous = await fs.readFile(target.targetKey, 'utf8')
    if (version(previous) !== String(expected.version)) {
      const error = new Error('stale version')
      error.code = 'FS_STALE_VERSION'
      throw error
    }
    await fs.unlink(target.targetKey)
    return { before: previous }
  }
}

function version(content) {
  return `v-${createHash('sha256').update(content).digest('hex')}`
}

async function versionOf(file) {
  return version(await fs.readFile(file, 'utf8'))
}

test('Host service creates, edits, conflicts, repairs source, and deletes inside a workspace project root', async () => {
  const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-skill-manager-host-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = path.join(temporary, 'home')
  try {
    const workspaceDirectory = path.join(temporary, 'repo', 'package')
    await fs.mkdir(path.join(temporary, 'repo', '.git'), { recursive: true })
    await fs.mkdir(workspaceDirectory, { recursive: true })
    const profile = []
    const ctx = {
      fs: new MemoryVersionedFs(),
      logger: { warn() {} },
      get(name) {
        if (name === 'skills') {
          return {
            async snapshot() {
              return { skills: profile.slice(), complete: true }
            },
          }
        }
        return undefined
      },
      workspaceRegistry: {
        list: () => [{ id: 'workspace-1', title: 'Fixture', defaultEnvironmentId: 'env-1' }],
        environments: {
          mainDirectory: () => workspaceDirectory,
        },
      },
    }
    const service = new SkillManagerService(ctx)
    const location = { scope: 'workspace', workspaceId: 'workspace-1' }

    const initial = await service.state(location)
    assert.equal(initial.root, path.join(temporary, 'repo', '.dsh', 'skills'))
    assert.equal(initial.rootExists, false)
    assert.deepEqual(initial.items, [])

    const created = await service.create({
      ...location,
      name: 'fixture-review',
      description: 'Review fixtures.',
      body: '# Review\n\nInspect the fixture.\n',
    })
    assert.equal(created.name, 'fixture-review')
    assert.equal(created.format, 'bundle')
    assert.equal(created.modelInvocable, true)
    assert.equal(created.userInvocable, true)
    const skillFile = path.join(initial.root, 'fixture-review', 'SKILL.md')
    assert.equal(created.filePath, skillFile)
    const firstContent = await fs.readFile(skillFile, 'utf8')
    assert.match(firstContent, /name: fixture-review/)

    profile.push({ name: 'fixture-review', path: skillFile, source: 'project-dsh' })
    const listed = await service.state(location)
    assert.equal(listed.items.length, 1)
    assert.equal(listed.items[0].effective, true)
    assert.equal(listed.effectiveAvailable, true)

    const saved = await service.save({
      ...location,
      id: created.id,
      version: created.version,
      description: 'Review fixtures carefully.',
      whenToUse: 'Before publishing a fixture.',
      modelInvocable: false,
      userInvocable: true,
      body: '# Review\n\nInspect the fixture and its resources.\n',
    })
    assert.equal(saved.description, 'Review fixtures carefully.')
    assert.equal(saved.modelInvocable, false)
    assert.equal(saved.whenToUse, 'Before publishing a fixture.')
    assert.notEqual(saved.version, created.version)
    assert.match(await fs.readFile(skillFile, 'utf8'), /Inspect the fixture and its resources\./)

    await fs.writeFile(skillFile, firstContent, 'utf8')
    await assert.rejects(
      service.save({
        ...location, id: created.id, version: saved.version,
        description: 'This must conflict.', whenToUse: '', modelInvocable: true, userInvocable: true, body: 'No.',
      }),
      error => error.code === 'conflict' && error.status === 409,
    )
    assert.match(await fs.readFile(skillFile, 'utf8'), /Inspect the fixture\./)

    const brokenFile = path.join(initial.root, 'broken-fixture.md')
    await fs.writeFile(brokenFile, '---\nname: Bad Name\ndescription: Broken.\n---\n', 'utf8')
    const brokenState = await service.state(location)
    const broken = brokenState.items.find(entry => entry.displayName === 'broken-fixture')
    assert.equal(broken.invalid, 'invalid_name')
    const brokenItem = await service.item({ ...location, id: broken.id })
    await assert.rejects(
      service.saveRaw({ ...location, id: broken.id, version: brokenItem.version, content: brokenItem.content }),
      error => error.code === 'invalid_name' && error.status === 422,
    )
    const repaired = await service.saveRaw({
      ...location,
      id: broken.id,
      version: brokenItem.version,
      content: '---\nname: broken-fixture\ndescription: Repaired fixture.\n---\nNow valid.\n',
    })
    assert.equal(repaired.name, 'broken-fixture')
    assert.equal(repaired.invalid, undefined)

    await service.remove({ ...location, id: created.id, version: await versionOf(skillFile) })
    await assert.rejects(fs.lstat(path.join(initial.root, 'fixture-review')), error => error.code === 'ENOENT')
    await service.remove({ ...location, id: broken.id, version: await versionOf(brokenFile) })
    await assert.rejects(fs.lstat(brokenFile), error => error.code === 'ENOENT')
    const trash = path.join(temporary, 'repo', '.dsh', '.skill-manager-trash')
    await assert.rejects(fs.lstat(trash), error => error.code === 'ENOENT')
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await fs.rm(temporary, { recursive: true, force: true })
  }
})

test('Host service edits resources, renames skills, exports archives, and imports safely', async () => {
  const temporary = await fs.mkdtemp(path.join(os.tmpdir(), 'dsh-skill-manager-features-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = path.join(temporary, 'home')
  try {
    const workspaceDirectory = path.join(temporary, 'repo', 'package')
    await fs.mkdir(path.join(temporary, 'repo', '.git'), { recursive: true })
    await fs.mkdir(workspaceDirectory, { recursive: true })
    const ctx = {
      fs: new MemoryVersionedFs(),
      logger: { warn() {}, error() {} },
      get(name) {
        if (name === 'skills') return { async snapshot() { return { skills: [], complete: true } } }
        return undefined
      },
      workspaceRegistry: {
        list: () => [{ id: 'workspace-1', title: 'Fixture', defaultEnvironmentId: 'env-1' }],
        environments: { mainDirectory: () => workspaceDirectory },
      },
    }
    const service = new SkillManagerService(ctx)
    const location = { scope: 'workspace', workspaceId: 'workspace-1' }
    const created = await service.create({
      ...location,
      name: 'feature-skill',
      description: 'Exercise 0.2.0 features.',
      body: '# Features\n\nKeep this body intact.\n',
    })
    const bundle = path.join(temporary, 'repo', '.dsh', 'skills', 'feature-skill')
    const skillFile = path.join(bundle, 'SKILL.md')

    const resource = await service.saveResource({
      ...location, id: created.id, path: 'references/checklist.md', content: '# Checklist\n\n- first\n',
    })
    assert.equal(resource.resource.editable, true)
    assert.equal(resource.resource.path, 'references/checklist.md')
    assert.deepEqual(resource.item.resources.map(entry => entry.path), ['references/checklist.md'])
    const script = await service.saveResource({
      ...location, id: created.id, path: 'scripts/check.mjs', content: 'export const ok = true\n',
    })
    assert.equal(script.resource.editable, true)
    await fs.mkdir(path.join(bundle, 'assets'), { recursive: true })
    await fs.writeFile(path.join(bundle, 'assets', 'logo.bin'), Buffer.from([0, 255, 1, 2, 3]))
    const binary = await service.resource({ ...location, id: created.id, path: 'assets/logo.bin' })
    assert.equal(binary.editable, false)
    assert.equal(binary.reason, 'binary')

    await assert.rejects(
      service.saveResource({ ...location, id: created.id, path: 'references/checklist.md', version: 'stale', content: 'nope' }),
      error => error.code === 'conflict' && error.status === 409,
    )
    const checklist = await service.resource({ ...location, id: created.id, path: 'references/checklist.md' })
    const updatedChecklist = await service.saveResource({
      ...location, id: created.id, path: 'references/checklist.md', version: checklist.version,
      content: '# Checklist\n\n- first\n- second\n',
    })
    assert.notEqual(updatedChecklist.resource.version, checklist.version)
    assert.match(await fs.readFile(path.join(bundle, 'references', 'checklist.md'), 'utf8'), /- second/)
    for (const invalid of ['../outside.txt', '/absolute.txt', 'C:\\outside.txt', 'SKILL.md']) {
      await assert.rejects(
        service.saveResource({ ...location, id: created.id, path: invalid, content: 'nope' }),
        error => error.status >= 400,
      )
    }
    assert.equal(await fs.readFile(skillFile, 'utf8').then(text => text.includes('name: feature-skill')), true)

    await assert.rejects(
      service.rename({ ...location, id: created.id, version: 'stale', name: 'renamed-feature' }),
      error => error.code === 'conflict',
    )
    const renamed = await service.rename({ ...location, id: created.id, version: created.version, name: 'renamed-feature' })
    assert.equal(renamed.name, 'renamed-feature')
    assert.notEqual(renamed.id, created.id)
    assert.equal(renamed.description, 'Exercise 0.2.0 features.')
    assert.deepEqual(renamed.resources.map(entry => entry.path), ['assets/logo.bin', 'references/checklist.md', 'scripts/check.mjs'])
    await assert.rejects(fs.lstat(bundle), error => error.code === 'ENOENT')
    const renamedBundle = path.join(temporary, 'repo', '.dsh', 'skills', 'renamed-feature')
    const renamedFile = path.join(renamedBundle, 'SKILL.md')
    const renamedContent = await fs.readFile(renamedFile, 'utf8')
    assert.match(renamedContent, /name: renamed-feature/)
    assert.match(renamedContent, /Keep this body intact\./)
    assert.match(await fs.readFile(path.join(renamedBundle, 'references', 'checklist.md'), 'utf8'), /- second/)
    assert.deepEqual(await fs.readFile(path.join(renamedBundle, 'assets', 'logo.bin')), Buffer.from([0, 255, 1, 2, 3]))

    const other = await service.create({
      ...location, name: 'another-skill', description: 'Existing target.', body: 'Existing.\n',
    })
    await assert.rejects(
      service.rename({ ...location, id: renamed.id, version: renamed.version, name: 'another-skill' }),
      error => error.code === 'already_exists' && error.status === 409,
    )
    assert.ok(other.name === 'another-skill')
    assert.deepEqual(await fs.readFile(path.join(renamedBundle, 'assets', 'logo.bin')), Buffer.from([0, 255, 1, 2, 3]))

    const exported = await service.exportSkill({ ...location, id: renamed.id })
    assert.equal(exported.filename, 'renamed-feature.zip')
    assert.equal(exported.mime, 'application/zip')
    const parsedExport = readSkillArchive(decodeArchiveBase64(exported.base64))
    assert.equal(parsedExport.format, 'bundle')
    assert.equal(parsedExport.name, 'renamed-feature')
    assert.deepEqual(parsedExport.resources.map(entry => entry.path), ['assets/logo.bin', 'references/checklist.md', 'scripts/check.mjs'])

    const flatFile = path.join(temporary, 'repo', '.dsh', 'skills', 'flat-feature.md')
    await fs.writeFile(flatFile, '---\nname: flat-feature\ndescription: Flat fixture.\n---\nFlat body.\n', 'utf8')
    const withFlat = await service.state(location)
    const flatEntry = withFlat.items.find(entry => entry.name === 'flat-feature')
    const flatExported = await service.exportSkill({ ...location, id: flatEntry.id })
    assert.equal(readSkillArchive(decodeArchiveBase64(flatExported.base64)).format, 'flat')
    const flatRenamed = await service.rename({
      ...location, id: flatEntry.id, version: flatEntry.version, name: 'flat-renamed',
    })
    assert.equal(flatRenamed.format, 'flat')
    assert.equal(flatRenamed.filePath, path.join(temporary, 'repo', '.dsh', 'skills', 'flat-renamed.md'))
    await assert.rejects(fs.lstat(flatFile), error => error.code === 'ENOENT')
    assert.match(await fs.readFile(flatRenamed.filePath, 'utf8'), /name: flat-renamed/)

    await assert.rejects(
      service.importSkill({ ...location, archive: exported.base64 }),
      error => error.code === 'already_exists' && error.status === 409,
    )
    const imported = await service.importSkill({ ...location, archive: exported.base64, name: 'imported-feature' })
    assert.equal(imported.name, 'imported-feature')
    assert.equal(imported.format, 'bundle')
    assert.equal(imported.description, 'Exercise 0.2.0 features.')
    assert.deepEqual(imported.resources.map(entry => entry.path), ['assets/logo.bin', 'references/checklist.md', 'scripts/check.mjs'])
    const importedBundle = path.join(temporary, 'repo', '.dsh', 'skills', 'imported-feature')
    assert.match(await fs.readFile(path.join(importedBundle, 'SKILL.md'), 'utf8'), /name: imported-feature/)
    assert.deepEqual(await fs.readFile(path.join(importedBundle, 'assets', 'logo.bin')), Buffer.from([0, 255, 1, 2, 3]))

    const flatArchive = encodeArchiveBase64(createSkillZip([{
      path: 'flat-imported.md',
      data: Buffer.from('---\nname: flat-imported\ndescription: Imported flat skill.\n---\nImported flat body.\n', 'utf8'),
    }]))
    const importedFlat = await service.importSkill({ scope: 'global', archive: flatArchive })
    assert.equal(importedFlat.format, 'flat')
    assert.equal(importedFlat.name, 'flat-imported')
    assert.equal(importedFlat.filePath, path.join(temporary, 'home', 'skills', 'flat-imported.md'))
    assert.match(await fs.readFile(importedFlat.filePath, 'utf8'), /Imported flat body\./)
    assert.deepEqual(importedFlat.resources, [])

    const relativeAfterImport = (await fs.readdir(path.join(temporary, 'repo', '.dsh', 'skills'))).sort()
    assert.deepEqual(relativeAfterImport, ['another-skill', 'flat-renamed.md', 'imported-feature', 'renamed-feature'])
    const traversal = encodeArchiveBase64(zipSync({ '../escape.md': Buffer.from('---\nname: escape\ndescription: Escape.\n---\n', 'utf8') }))
    await assert.rejects(
      service.importSkill({ ...location, archive: traversal }),
      error => error.code === 'invalid_archive_path',
    )
    await assert.rejects(fs.lstat(path.join(temporary, 'repo', '.dsh', 'escape.md')), error => error.code === 'ENOENT')

    const importedScript = imported.resources.find(entry => entry.path === 'scripts/check.mjs')
    const scriptDetail = await service.resource({ ...location, id: imported.id, path: importedScript.path })
    assert.equal(scriptDetail.editable, true)
    await assert.rejects(
      service.deleteResource({ ...location, id: imported.id, path: scriptDetail.path, version: 'stale' }),
      error => error.code === 'conflict',
    )
    const deleted = await service.deleteResource({ ...location, id: imported.id, path: scriptDetail.path, version: scriptDetail.version })
    assert.equal(deleted.deleted, true)
    assert.equal(deleted.item.resources.some(entry => entry.path === 'scripts/check.mjs'), false)
    await assert.rejects(fs.lstat(path.join(importedBundle, 'scripts', 'check.mjs')), error => error.code === 'ENOENT')
    await assert.rejects(fs.lstat(path.join(importedBundle, 'scripts')), error => error.code === 'ENOENT')
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await fs.rm(temporary, { recursive: true, force: true })
  }
})
