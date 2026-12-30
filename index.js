import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {
  MAX_ARCHIVE_BYTES,
  MAX_ARCHIVE_RESOURCES,
  MAX_ARCHIVE_UNCOMPRESSED_BYTES,
  createSkillZip,
  decodeArchiveBase64,
  encodeArchiveBase64,
  readSkillArchive,
} from './lib/archive.js'
import {
  MAX_RESOURCE_EDIT_BYTES,
  SkillInputError,
  createSkillContent,
  decodeId,
  encodeId,
  inspectBundle,
  listBundleResources,
  normalizeFields,
  parseSkillText,
  renameSkillContent,
  scanRoot,
  updateSkillContent,
  validateSafeRelativePath,
  validateSkillName,
} from './lib/skills.js'

export const inject = ['webServer', 'workspaceRegistry', 'fs']

const API_PREFIX = '/api/skill-manager'
const MAX_BODY_BYTES = Math.ceil(MAX_ARCHIVE_BYTES * 4 / 3) + 1024 * 1024
const MAX_CONTENT_BYTES = 1024 * 1024
const DEFAULT_SCOPE = 'global'
const API_ACTIONS = new Set([
  'state', 'item', 'create', 'save', 'saveRaw', 'rename', 'delete',
  'export', 'import', 'resource', 'resourceSave', 'resourceDelete',
])

class ApiError extends Error {
  constructor(status, code, detail) {
    super(code)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.detail = detail
  }
}

function errorResponse(res, status, code, detail) {
  if (res.headersSent) return
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.end(JSON.stringify({ error: { code, ...(detail === undefined ? {} : { detail }) } }))
}

function successResponse(res, value) {
  res.statusCode = 200
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.end(JSON.stringify(value))
}

async function readJsonBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) throw new ApiError(413, 'body_too_large')
    chunks.push(chunk)
  }
  if (size === 0) return {}
  let value
  try {
    value = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    throw new ApiError(400, 'invalid_json')
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ApiError(400, 'invalid_json')
  return value
}

function resolveDshHome() {
  const configured = process.env.DSH_HOME?.trim()
  return configured ? path.resolve(configured) : path.join(os.homedir(), '.dsh')
}

async function canonicalPotential(target) {
  const absolute = path.resolve(target)
  try {
    return await fs.realpath(absolute)
  } catch (error) {
    if (!error || typeof error !== 'object' || error.code !== 'ENOENT') throw error
    const parent = path.dirname(absolute)
    if (parent === absolute) return absolute
    return path.join(await canonicalPotential(parent), path.basename(absolute))
  }
}

function isInside(root, candidate) {
  const relative = path.relative(root, candidate)
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative))
}

function samePath(left, right) {
  const a = path.resolve(left)
  const b = path.resolve(right)
  return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b
}

async function findProjectRoot(directory) {
  let current = await fs.realpath(directory)
  const start = current
  for (;;) {
    try {
      await fs.lstat(path.join(current, '.git'))
      return current
    } catch {
      // Keep walking; a missing marker at one level says nothing about its parent.
    }
    const parent = path.dirname(current)
    if (parent === current) return start
    current = parent
  }
}

function descriptionOfSource(source) {
  switch (source) {
    case 'user-dsh': return 'global'
    case 'project-dsh': return 'workspace'
    case 'project-agents': return 'agents'
    case 'user-agents': return 'agents'
    case 'bundled': return 'bundled'
    case 'runtime': return 'runtime'
    case 'custom': return 'custom'
    default: return 'other'
  }
}

function mapKnownError(error, logger) {
  if (error instanceof ApiError) return error
  if (error instanceof SkillInputError) {
    const status = error.code === 'archive_too_large' || error.code === 'archive_too_many_files'
      ? 413
      : error.code === 'archive_failed' ? 500 : 422
    return new ApiError(status, error.code, error.detail)
  }
  const code = error && typeof error === 'object' ? String(error.code ?? '') : ''
  const message = error instanceof Error ? error.message : String(error)
  if (/FS_ALREADY_EXISTS|EEXIST|ENOTEMPTY/i.test(`${code} ${message}`)) return new ApiError(409, 'already_exists')
  if (/EXDEV/i.test(`${code} ${message}`)) return new ApiError(409, 'rename_failed')
  if (/STALE_VERSION|stale version/i.test(`${code} ${message}`)) return new ApiError(409, 'conflict')
  if (/FS_NOT_FOUND|ENOENT/i.test(`${code} ${message}`)) return new ApiError(404, 'not_found')
  if (/EACCES|EPERM|ACCESS_DENIED|permission|access denied/i.test(`${code} ${message}`)) return new ApiError(403, 'permission_denied')
  logger?.warn?.('skill-manager operation failed', error)
  return new ApiError(500, 'internal_error')
}

function readOnlyError(record) {
  return new ApiError(409, record.readOnlyReason === 'symlink' ? 'read_only_symlink' : `read_only_${record.readOnlyReason ?? 'skill'}`)
}

function decodeUtf8(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return null
  }
}

export class SkillManagerService {
  constructor(ctx) {
    this.ctx = ctx
    this.queue = Promise.resolve()
  }

  serialize(operation) {
    const run = this.queue.then(operation, operation)
    this.queue = run.then(() => undefined, () => undefined)
    return run
  }

  async globalContext() {
    const root = await canonicalPotential(path.join(resolveDshHome(), 'skills'))
    return {
      scope: 'global',
      root,
      rootExists: (await scanRoot(root)).exists,
      projectRoot: undefined,
      workspace: undefined,
    }
  }

  async workspaceEntries() {
    const registry = this.ctx.workspaceRegistry
    const workspaces = registry.list()
    const entries = await Promise.all(workspaces.map(async (workspace) => {
      let directory
      try {
        directory = registry.environments.mainDirectory(workspace.defaultEnvironmentId)
      } catch {
        return {
          id: workspace.id,
          title: workspace.title,
          directory: '',
          projectRoot: '',
          skillDir: '',
          available: false,
          reason: 'workspace_unavailable',
        }
      }
      try {
        const stat = await fs.stat(directory)
        if (!stat.isDirectory()) throw new Error('not a directory')
        const projectRoot = await findProjectRoot(directory)
        const skillDir = await canonicalPotential(path.join(projectRoot, '.dsh', 'skills'))
        return {
          id: workspace.id,
          title: workspace.title,
          directory: await canonicalPotential(directory),
          projectRoot,
          skillDir,
          available: true,
        }
      } catch {
        return {
          id: workspace.id,
          title: workspace.title,
          directory,
          projectRoot: '',
          skillDir: '',
          available: false,
          reason: 'workspace_unavailable',
        }
      }
    }))
    return entries
  }

  async workspaceContext(workspaceId) {
    if (typeof workspaceId !== 'string' || workspaceId.length === 0) throw new ApiError(400, 'workspace_required')
    const workspace = (await this.workspaceEntries()).find(entry => entry.id === workspaceId)
    if (!workspace) throw new ApiError(404, 'workspace_not_found')
    if (!workspace.available) throw new ApiError(409, 'workspace_unavailable')
    const scanned = await scanRoot(workspace.skillDir)
    return {
      scope: 'workspace',
      root: workspace.skillDir,
      rootExists: scanned.exists,
      projectRoot: workspace.projectRoot,
      workspace,
    }
  }

  async resolveContext(request) {
    const scope = request.scope === undefined ? DEFAULT_SCOPE : request.scope
    if (scope === 'global') return this.globalContext()
    if (scope === 'workspace') return this.workspaceContext(request.workspaceId)
    throw new ApiError(400, 'invalid_scope')
  }

  targetRecord(context, rel) {
    const parts = rel.split('/')
    const target = path.join(context.root, ...parts)
    if (!isInside(context.root, target)) throw new ApiError(400, 'invalid_skill_id')
    const bundleDirectory = parts.length === 2 ? path.join(context.root, parts[0]) : undefined
    return { target, parts, bundleDirectory, format: parts.length === 2 ? 'bundle' : 'flat' }
  }

  async assertNameAvailable(context, name) {
    const existing = await scanRoot(context.root)
    const lower = name.toLowerCase()
    if (existing.items.some(item => item.name.toLowerCase() === lower || item.displayName.toLowerCase() === lower)) {
      throw new ApiError(409, 'already_exists')
    }
    for (const candidate of [path.join(context.root, name), path.join(context.root, `${name}.md`)]) {
      try {
        await fs.lstat(candidate)
        throw new ApiError(409, 'already_exists')
      } catch (error) {
        if (error instanceof ApiError) throw error
        if (!(error && typeof error === 'object' && error.code === 'ENOENT')) throw error
      }
    }
  }

  async readRecord(context, id) {
    const rel = decodeId(id)
    if (!rel) throw new ApiError(400, 'invalid_skill_id')
    const recordPath = this.targetRecord(context, rel)
    let linkInfo
    let fileInfo
    try {
      linkInfo = await fs.lstat(recordPath.target)
    } catch (error) {
      if (error && typeof error === 'object' && error.code === 'ENOENT') throw new ApiError(404, 'not_found')
      throw error
    }
    let topSymlink = linkInfo.isSymbolicLink()
    if (topSymlink) {
      throw new ApiError(409, 'read_only_symlink')
    }
    if (!linkInfo.isFile()) throw new ApiError(409, 'not_a_file')
    fileInfo = linkInfo

    let bundle
    if (recordPath.format === 'bundle') {
      const stat = await fs.lstat(recordPath.bundleDirectory)
      if (stat.isSymbolicLink()) throw new ApiError(409, 'read_only_symlink')
      if (!stat.isDirectory()) throw new ApiError(409, 'not_a_directory')
      bundle = await inspectBundle(recordPath.bundleDirectory)
    }

    const content = fileInfo.size > MAX_CONTENT_BYTES ? undefined : await fs.readFile(recordPath.target, 'utf8')
    const fsTarget = await this.ctx.fs.resolve(recordPath.target)
    const info = await this.ctx.fs.stat(fsTarget)
    if (!info || info.type !== 'file') throw new ApiError(404, 'not_found')
    const parsed = content === undefined
      ? { ok: false, code: 'file_too_large' }
      : parseSkillText(content)
    return {
      id,
      rel,
      ...recordPath,
      fsTarget,
      version: String(info.version),
      content,
      parsed,
      bundle,
      readOnly: Boolean(bundle?.symlinks || content === undefined),
      readOnlyReason: bundle?.symlinks ? 'symlink' : content === undefined ? 'file_too_large' : undefined,
      topSymlink,
    }
  }

  async viewRecord(context, id) {
    const record = await this.readRecord(context, id)
    if (record.format === 'bundle') {
      const listed = await listBundleResources(record.bundleDirectory)
      record.resources = listed.resources
      record.resourcesTruncated = listed.truncated
    } else {
      record.resources = []
      record.resourcesTruncated = false
    }
    return this.itemView(context, record)
  }

  async itemView(context, record) {
    const base = record.parsed.ok
      ? {
          name: record.parsed.value.name,
          displayName: record.parsed.value.name,
          description: record.parsed.value.description,
          whenToUse: record.parsed.value.whenToUse,
          modelInvocable: record.parsed.value.modelInvocable,
          userInvocable: record.parsed.value.userInvocable,
          invalid: undefined,
        }
      : {
          name: record.rel.split('/')[0].replace(/\.md$/, ''),
          displayName: record.rel.split('/')[0].replace(/\.md$/, ''),
          description: '',
          whenToUse: '',
          modelInvocable: true,
          userInvocable: true,
          invalid: record.parsed.code,
          detail: record.parsed.detail,
        }
    return {
      id: record.id,
      ...base,
      filePath: record.target,
      format: record.format,
      version: record.version,
      readOnly: record.readOnly,
      readOnlyReason: record.readOnlyReason,
      resourceCount: record.bundle?.resourceCount ?? 0,
      resourcesTruncated: record.resourcesTruncated ?? record.bundle?.truncated ?? false,
      ...(Array.isArray(record.resources) ? { resources: record.resources } : {}),
      content: record.content,
      body: record.parsed.ok ? record.parsed.value.body : '',
    }
  }

  async effectiveSnapshot(context) {
    const skills = this.ctx.get('skills')
    if (!skills) return { available: false, skills: [], complete: false }
    try {
      const snapshot = await skills.snapshot(context.workspace ? { cwd: context.workspace.directory } : {})
      return { available: true, skills: snapshot.skills, complete: snapshot.complete }
    } catch (error) {
      this.ctx.logger?.warn?.('skill-manager could not read the effective skill catalog', error)
      return { available: false, skills: [], complete: false }
    }
  }

  decorateItem(item, activeRoot, effective, extra) {
    const valid = item.invalid === undefined && item.version !== null
    let shadowedBy = null
    let effectiveMatch = null
    if (valid && effective.available) {
      const matches = effective.skills.filter(skill => skill.name === item.name)
      if (matches.length > 0) {
        effectiveMatch = matches.find(skill => typeof skill.path === 'string' && samePath(skill.path, path.join(activeRoot, ...item.rel.split('/'))))
        if (!effectiveMatch) {
          const winner = matches[0]
          shadowedBy = descriptionOfSource(winner.source)
        }
      }
    }
    return {
      ...item,
      displayName: item.displayName || item.name,
      effective: effectiveMatch ? true : null,
      shadowedBy,
      overridesGlobal: extra.overridesGlobal === true,
      shadowedInWorkspace: extra.shadowedInWorkspace === true,
    }
  }

  async state(request) {
    const context = await this.resolveContext(request)
    const active = await scanRoot(context.root)
    const globalContext = request.scope === 'global' ? context : await this.globalContext()
    let workspaceContext
    if (request.scope === 'workspace') workspaceContext = context
    else if (typeof request.workspaceId === 'string' && request.workspaceId.length > 0) {
      try {
        workspaceContext = await this.workspaceContext(request.workspaceId)
      } catch {
        workspaceContext = undefined
      }
    }

    const globalScan = request.scope === 'global' ? active : await scanRoot(globalContext.root)
    const workspaceScan = request.scope === 'workspace'
      ? active
      : workspaceContext
        ? await scanRoot(workspaceContext.root)
        : { exists: false, items: [] }
    const globalNames = new Set(globalScan.items.filter(item => item.invalid === undefined).map(item => item.name))
    const workspaceNames = new Set(workspaceScan.items.filter(item => item.invalid === undefined).map(item => item.name))
    const effective = await this.effectiveSnapshot(context)

    const items = []
    for (const item of active.items) {
      let version = null
      let readOnly = item.readOnly
      let readOnlyReason = item.readOnlyReason
      try {
        const record = await this.readRecord(context, item.id)
        version = record.version
        readOnly = readOnly || record.readOnly
        readOnlyReason = readOnlyReason || record.readOnlyReason
      } catch (error) {
        if (error instanceof ApiError && error.code === 'not_found') continue
        readOnly = true
        readOnlyReason = readOnlyReason || 'unreadable_skill'
      }
      items.push(this.decorateItem({
        ...item,
        version,
        readOnly,
        readOnlyReason,
      }, context.root, effective, {
        overridesGlobal: request.scope === 'workspace' && globalNames.has(item.displayName),
        shadowedInWorkspace: request.scope === 'global' && workspaceNames.has(item.displayName),
      }))
    }

    const other = effective.skills
      .filter((skill) => {
        if (typeof skill.path !== 'string') return true
        return !isInside(context.root, path.resolve(skill.path))
      })
      .map(skill => ({
        name: skill.name,
        description: skill.description,
        whenToUse: skill.whenToUse,
        source: skill.source,
        sourceKind: descriptionOfSource(skill.source),
        provider: skill.provider,
        modelInvocable: skill.invocation.modelInvocable,
        userInvocable: skill.invocation.userInvocable,
      }))

    return {
      scope: context.scope,
      root: context.root,
      rootExists: active.exists,
      projectRoot: context.projectRoot,
      workspace: context.workspace,
      workspaces: await this.workspaceEntries(),
      items,
      other,
      effectiveAvailable: effective.available,
      effectiveComplete: effective.complete,
    }
  }

  async item(request) {
    const context = await this.resolveContext(request)
    return this.viewRecord(context, request.id)
  }

  assertVersion(record, supplied) {
    if (typeof supplied !== 'string' || supplied !== record.version) throw new ApiError(409, 'conflict')
  }

  async create(request) {
    return this.serialize(async () => {
      const context = await this.resolveContext(request)
      const fields = normalizeFields(request)
      validateSkillName(fields.name)
      await this.assertNameAvailable(context, fields.name)

      const body = request.body === undefined ? `# ${fields.name}\n\nDescribe the workflow this skill should follow.\n` : request.body
      const content = createSkillContent({ ...fields, body })
      const directory = path.join(context.root, fields.name)
      const targetPath = path.join(directory, 'SKILL.md')
      await fs.mkdir(directory, { recursive: true })
      try {
        const fsTarget = await this.ctx.fs.resolve(targetPath)
        await this.ctx.fs.writeText(fsTarget, content, { kind: 'createIfAbsent' }, undefined, {
          mode: 'danger-full-access',
          workspaceRoot: context.root,
        })
      } catch (error) {
        await fs.rmdir(directory).catch(() => undefined)
        throw error
      }
      const id = encodeId(`${fields.name}/SKILL.md`)
      return this.viewRecord(context, id)
    })
  }

  async save(request) {
    return this.serialize(async () => {
      const context = await this.resolveContext(request)
      const record = await this.readRecord(context, request.id)
      if (record.readOnly) throw new ApiError(409, record.readOnlyReason === 'symlink' ? 'read_only_symlink' : `read_only_${record.readOnlyReason ?? 'skill'}`)
      if (!record.parsed.ok) throw new ApiError(422, 'invalid_skill', record.parsed.code)
      this.assertVersion(record, request.version)
      const content = updateSkillContent(record.content, {
        description: request.description,
        whenToUse: request.whenToUse,
        modelInvocable: request.modelInvocable,
        userInvocable: request.userInvocable,
        body: request.body,
      })
      try {
        await this.ctx.fs.writeText(record.fsTarget, content, { kind: 'replaceIfVersion', version: record.version }, undefined, {
          mode: 'danger-full-access',
          workspaceRoot: context.root,
        })
      } catch (error) {
        throw mapKnownError(error, this.ctx.logger)
      }
      return this.viewRecord(context, request.id)
    })
  }

  async saveRaw(request) {
    return this.serialize(async () => {
      const context = await this.resolveContext(request)
      const record = await this.readRecord(context, request.id)
      if (record.readOnly) throw new ApiError(409, record.readOnlyReason === 'symlink' ? 'read_only_symlink' : `read_only_${record.readOnlyReason ?? 'skill'}`)
      this.assertVersion(record, request.version)
      if (typeof request.content !== 'string') throw new ApiError(400, 'invalid_content')
      if (Buffer.byteLength(request.content, 'utf8') > MAX_CONTENT_BYTES) throw new ApiError(413, 'file_too_large')
      const parsed = parseSkillText(request.content)
      if (!parsed.ok) throw new ApiError(422, parsed.code, parsed.detail)
      if (record.parsed.ok && parsed.value.name !== record.parsed.value.name) {
        throw new ApiError(409, 'name_change_forbidden')
      }
      try {
        await this.ctx.fs.writeText(record.fsTarget, request.content, { kind: 'replaceIfVersion', version: record.version }, undefined, {
          mode: 'danger-full-access',
          workspaceRoot: context.root,
        })
      } catch (error) {
        throw mapKnownError(error, this.ctx.logger)
      }
      return this.viewRecord(context, request.id)
    })
  }

  async rename(request) {
    return this.serialize(async () => {
      const context = await this.resolveContext(request)
      const record = await this.readRecord(context, request.id)
      if (record.readOnly) throw readOnlyError(record)
      if (!record.parsed.ok) throw new ApiError(422, 'invalid_skill', record.parsed.code)
      this.assertVersion(record, request.version)
      const name = validateSkillName(typeof request.name === 'string' ? request.name.trim() : request.name)
      const currentName = record.parsed.value.name
      const desiredRel = record.format === 'bundle' ? `${name}/SKILL.md` : `${name}.md`
      const desired = this.targetRecord(context, desiredRel)
      const sameFile = desiredRel === record.rel || samePath(record.target, desired.target)

      if (!sameFile) {
        const existing = await scanRoot(context.root)
        const lower = name.toLowerCase()
        if (existing.items.some(item => item.id !== record.id
          && (item.name.toLowerCase() === lower || item.displayName.toLowerCase() === lower))) {
          throw new ApiError(409, 'already_exists')
        }
        for (const candidate of [path.join(context.root, name), path.join(context.root, `${name}.md`)]) {
          if (samePath(candidate, record.target) || (record.bundleDirectory && samePath(candidate, record.bundleDirectory))) continue
          try {
            await fs.lstat(candidate)
            throw new ApiError(409, 'already_exists')
          } catch (error) {
            if (error instanceof ApiError) throw error
            if (!(error && typeof error === 'object' && error.code === 'ENOENT')) throw error
          }
        }
      }

      if (sameFile && currentName === name) return this.viewRecord(context, record.id)
      const content = currentName === name ? record.content : renameSkillContent(record.content, name)
      const writePolicy = { mode: 'danger-full-access', workspaceRoot: context.root }

      if (sameFile) {
        try {
          await this.ctx.fs.writeText(record.fsTarget, content, { kind: 'replaceIfVersion', version: record.version }, undefined, writePolicy)
        } catch (error) {
          throw mapKnownError(error, this.ctx.logger)
        }
        return this.viewRecord(context, record.id)
      }

      const fresh = await this.ctx.fs.stat(record.fsTarget)
      if (!fresh || String(fresh.version) !== record.version) throw new ApiError(409, 'conflict')
      const movingDirectory = record.format === 'bundle'
      const from = movingDirectory ? record.bundleDirectory : record.target
      const to = movingDirectory ? desired.bundleDirectory : desired.target
      if (movingDirectory) {
        const current = await fs.lstat(from)
        if (current.isSymbolicLink() || !current.isDirectory()) throw new ApiError(409, 'target_changed')
      }
      try {
        await fs.rename(from, to)
      } catch (error) {
        const code = error && typeof error === 'object' ? String(error.code ?? '') : ''
        if (code === 'EPERM' || code === 'EBUSY') throw new ApiError(409, 'file_in_use')
        throw mapKnownError(error, this.ctx.logger)
      }
      try {
        if (content !== record.content) {
          const nextFsTarget = await this.ctx.fs.resolve(desired.target)
          await this.ctx.fs.writeText(nextFsTarget, content, { kind: 'replaceIfVersion', version: record.version }, undefined, writePolicy)
        }
      } catch (error) {
        try {
          await fs.rename(to, from)
        } catch (rollbackError) {
          this.ctx.logger?.error?.('skill-manager could not roll back a failed rename', rollbackError)
          throw new ApiError(500, 'rename_rollback_failed')
        }
        throw mapKnownError(error, this.ctx.logger)
      }
      return this.viewRecord(context, encodeId(desiredRel))
    })
  }

  async exportSkill(request) {
    const context = await this.resolveContext(request)
    const record = await this.readRecord(context, request.id)
    if (record.content === undefined) throw new ApiError(413, 'file_too_large')
    if (record.readOnly) throw readOnlyError(record)
    if (!record.parsed.ok) throw new ApiError(422, 'invalid_skill', record.parsed.code)
    const name = record.parsed.value.name
    const entries = []

    if (record.format === 'bundle') {
      const listed = await listBundleResources(record.bundleDirectory, { limit: 5000 })
      if (listed.symlinks) throw new ApiError(409, 'read_only_symlink')
      if (listed.truncated || listed.resources.length > MAX_ARCHIVE_RESOURCES) {
        throw new ApiError(413, 'archive_too_many_files')
      }
      let totalBytes = Buffer.byteLength(record.content, 'utf8')
      for (const resource of listed.resources) totalBytes += resource.size
      if (totalBytes > MAX_ARCHIVE_UNCOMPRESSED_BYTES) throw new ApiError(413, 'archive_too_large')
      entries.push({ path: `${name}/SKILL.md`, data: Buffer.from(record.content, 'utf8') })
      for (const resource of listed.resources) {
        let bytes
        try {
          bytes = await fs.readFile(path.join(record.bundleDirectory, ...resource.path.split('/')))
        } catch (error) {
          throw mapKnownError(error, this.ctx.logger)
        }
        entries.push({ path: `${name}/${resource.path}`, data: bytes })
      }
    } else {
      entries.push({ path: `${name}.md`, data: Buffer.from(record.content, 'utf8') })
    }

    let archive
    try {
      archive = createSkillZip(entries)
    } catch (error) {
      throw mapKnownError(error, this.ctx.logger)
    }
    return {
      filename: `${name}.zip`,
      mime: 'application/zip',
      size: archive.length,
      base64: encodeArchiveBase64(archive),
    }
  }

  async importSkill(request) {
    return this.serialize(async () => {
      const context = await this.resolveContext(request)
      let pkg
      try {
        pkg = readSkillArchive(decodeArchiveBase64(request.archive))
      } catch (error) {
        throw mapKnownError(error, this.ctx.logger)
      }
      let name = pkg.name
      if (request.name !== undefined && request.name !== null) {
        if (typeof request.name !== 'string') throw new ApiError(422, 'invalid_name')
        const candidate = request.name.trim()
        if (candidate) {
          validateSkillName(candidate)
          name = candidate
        }
      }
      await this.assertNameAvailable(context, name)
      const content = name === pkg.name ? pkg.content : renameSkillContent(pkg.content, name)
      await fs.mkdir(context.root, { recursive: true })

      let staging
      let moved = false
      try {
        const stagingBase = `.skill-manager-import-${randomUUID()}`
        if (pkg.format === 'bundle') {
          staging = path.join(context.root, stagingBase)
          await fs.mkdir(staging, { recursive: true })
          await fs.writeFile(path.join(staging, 'SKILL.md'), content, 'utf8')
          for (const resource of pkg.resources) {
            const target = path.join(staging, ...resource.path.split('/'))
            if (!isInside(staging, target)) throw new ApiError(400, 'invalid_archive_path')
            await fs.mkdir(path.dirname(target), { recursive: true })
            await fs.writeFile(target, resource.data)
          }
          await this.moveNewEntry(staging, path.join(context.root, name))
          moved = true
          return await this.viewRecord(context, encodeId(`${name}/SKILL.md`))
        }
        staging = path.join(context.root, `${stagingBase}.md`)
        await fs.writeFile(staging, content, 'utf8')
        await this.moveNewEntry(staging, path.join(context.root, `${name}.md`))
        moved = true
        return await this.viewRecord(context, encodeId(`${name}.md`))
      } catch (error) {
        if (staging && !moved) await fs.rm(staging, { recursive: true, force: true }).catch(() => undefined)
        throw mapKnownError(error, this.ctx.logger)
      }
    })
  }

  async moveNewEntry(from, to) {
    try {
      await fs.lstat(to)
      throw new ApiError(409, 'already_exists')
    } catch (error) {
      if (error instanceof ApiError) throw error
      if (!(error && typeof error === 'object' && error.code === 'ENOENT')) throw error
    }
    try {
      await fs.rename(from, to)
    } catch (error) {
      const code = error && typeof error === 'object' ? String(error.code ?? '') : ''
      if (code === 'EPERM' || code === 'EBUSY') throw new ApiError(409, 'file_in_use')
      throw mapKnownError(error, this.ctx.logger)
    }
  }

  async resourceTarget(record, rawPath, { allowMissingParents = false } = {}) {
    if (record.format !== 'bundle') throw new ApiError(409, 'resources_unsupported')
    if (typeof rawPath !== 'string') throw new ApiError(422, 'invalid_resource_path')
    const normalized = rawPath.trim().replace(/\\/g, '/')
    try {
      validateSafeRelativePath(normalized, 'invalid_resource_path')
    } catch (error) {
      throw mapKnownError(error, this.ctx.logger)
    }
    if (normalized.toLowerCase() === 'skill.md') throw new ApiError(409, 'resource_protected')
    const parts = normalized.split('/')
    let current = record.bundleDirectory
    for (const segment of parts.slice(0, -1)) {
      current = path.join(current, segment)
      let stat
      try {
        stat = await fs.lstat(current)
      } catch (error) {
        if (allowMissingParents && error && typeof error === 'object' && error.code === 'ENOENT') break
        if (error && typeof error === 'object' && error.code === 'ENOENT') throw new ApiError(404, 'resource_not_found')
        throw error
      }
      if (stat.isSymbolicLink()) throw new ApiError(409, 'read_only_symlink')
      if (!stat.isDirectory()) {
        throw new ApiError(409, allowMissingParents ? 'resource_parent_not_directory' : 'resource_not_found')
      }
    }
    const target = path.join(record.bundleDirectory, ...parts)
    if (!isInside(record.bundleDirectory, target)) throw new ApiError(400, 'invalid_resource_path')
    return { path: normalized, target }
  }

  async resourceView(record, rel, target) {
    let info
    try {
      info = await fs.lstat(target)
    } catch (error) {
      if (error && typeof error === 'object' && error.code === 'ENOENT') throw new ApiError(404, 'resource_not_found')
      throw error
    }
    if (info.isSymbolicLink()) throw new ApiError(409, 'read_only_symlink')
    if (!info.isFile()) throw new ApiError(404, 'resource_not_found')
    const fsTarget = await this.ctx.fs.resolve(target)
    const versionInfo = await this.ctx.fs.stat(fsTarget)
    if (!versionInfo || versionInfo.type !== 'file') throw new ApiError(404, 'resource_not_found')
    const base = { path: rel, size: info.size, version: String(versionInfo.version) }
    if (info.size > MAX_RESOURCE_EDIT_BYTES) return { ...base, editable: false, reason: 'too_large' }
    let bytes
    try {
      bytes = await fs.readFile(target)
    } catch (error) {
      throw mapKnownError(error, this.ctx.logger)
    }
    if (bytes.includes(0)) return { ...base, size: bytes.length, editable: false, reason: 'binary' }
    const content = decodeUtf8(bytes)
    if (content === null) return { ...base, size: bytes.length, editable: false, reason: 'binary' }
    return { ...base, size: bytes.length, editable: true, content }
  }

  async pruneEmptyParents(root, start) {
    let current = path.resolve(start)
    while (isInside(root, current) && !samePath(current, root)) {
      try {
        await fs.rmdir(current)
      } catch {
        return
      }
      current = path.dirname(current)
    }
  }

  async resource(request) {
    const context = await this.resolveContext(request)
    const record = await this.readRecord(context, request.id)
    const target = await this.resourceTarget(record, request.path)
    return this.resourceView(record, target.path, target.target)
  }

  async saveResource(request) {
    return this.serialize(async () => {
      const context = await this.resolveContext(request)
      const record = await this.readRecord(context, request.id)
      if (record.readOnly) throw readOnlyError(record)
      if (record.format !== 'bundle') throw new ApiError(409, 'resources_unsupported')
      if (typeof request.content !== 'string') throw new ApiError(400, 'invalid_content')
      if (Buffer.byteLength(request.content, 'utf8') > MAX_RESOURCE_EDIT_BYTES) throw new ApiError(413, 'resource_too_large')
      const updating = request.version !== undefined
      if (updating && (typeof request.version !== 'string' || request.version.length === 0)) {
        throw new ApiError(400, 'invalid_version')
      }
      const target = await this.resourceTarget(record, request.path, { allowMissingParents: !updating })
      const writePolicy = { mode: 'danger-full-access', workspaceRoot: context.root }
      try {
        if (updating) {
          let info
          try {
            info = await fs.lstat(target.target)
          } catch (error) {
            if (error && typeof error === 'object' && error.code === 'ENOENT') throw new ApiError(404, 'resource_not_found')
            throw error
          }
          if (info.isSymbolicLink()) throw new ApiError(409, 'read_only_symlink')
          if (!info.isFile()) throw new ApiError(404, 'resource_not_found')
          const fsTarget = await this.ctx.fs.resolve(target.target)
          const current = await this.ctx.fs.stat(fsTarget)
          if (!current || current.type !== 'file') throw new ApiError(404, 'resource_not_found')
          if (String(current.version) !== request.version) throw new ApiError(409, 'conflict')
          await this.ctx.fs.writeText(fsTarget, request.content, { kind: 'replaceIfVersion', version: request.version }, undefined, writePolicy)
        } else {
          try {
            await fs.lstat(target.target)
            throw new ApiError(409, 'already_exists')
          } catch (error) {
            if (error instanceof ApiError) throw error
            if (!(error && typeof error === 'object' && error.code === 'ENOENT')) throw error
          }
          await fs.mkdir(path.dirname(target.target), { recursive: true })
          const fsTarget = await this.ctx.fs.resolve(target.target)
          await this.ctx.fs.writeText(fsTarget, request.content, { kind: 'createIfAbsent' }, undefined, writePolicy)
        }
      } catch (error) {
        throw mapKnownError(error, this.ctx.logger)
      }
      const resource = await this.resourceView(record, target.path, target.target)
      return { resource, item: await this.viewRecord(context, request.id) }
    })
  }

  async deleteResource(request) {
    return this.serialize(async () => {
      const context = await this.resolveContext(request)
      const record = await this.readRecord(context, request.id)
      if (record.readOnly) throw readOnlyError(record)
      if (record.format !== 'bundle') throw new ApiError(409, 'resources_unsupported')
      if (typeof request.version !== 'string' || request.version.length === 0) throw new ApiError(400, 'invalid_version')
      const target = await this.resourceTarget(record, request.path)
      let info
      try {
        info = await fs.lstat(target.target)
      } catch (error) {
        if (error && typeof error === 'object' && error.code === 'ENOENT') throw new ApiError(404, 'resource_not_found')
        throw error
      }
      if (info.isSymbolicLink()) throw new ApiError(409, 'read_only_symlink')
      if (!info.isFile()) throw new ApiError(404, 'resource_not_found')
      const fsTarget = await this.ctx.fs.resolve(target.target)
      const current = await this.ctx.fs.stat(fsTarget)
      if (!current || current.type !== 'file') throw new ApiError(404, 'resource_not_found')
      if (String(current.version) !== request.version) throw new ApiError(409, 'conflict')
      try {
        await this.ctx.fs.deleteFile(fsTarget, { version: request.version }, undefined, {
          mode: 'danger-full-access', workspaceRoot: context.root,
        })
      } catch (error) {
        throw mapKnownError(error, this.ctx.logger)
      }
      await this.pruneEmptyParents(record.bundleDirectory, path.dirname(target.target))
      return { deleted: true, item: await this.viewRecord(context, request.id) }
    })
  }

  async remove(request) {
    return this.serialize(async () => {
      const context = await this.resolveContext(request)
      const record = await this.readRecord(context, request.id)
      if (record.readOnly) throw new ApiError(409, record.readOnlyReason === 'symlink' ? 'read_only_symlink' : `read_only_${record.readOnlyReason ?? 'skill'}`)
      if (record.bundle?.symlinks) throw new ApiError(409, 'read_only_symlink')
      if (record.bundle?.truncated) throw new ApiError(409, 'bundle_too_large')
      this.assertVersion(record, request.version)

      if (record.format === 'bundle') {
        const folder = record.parts[0]
        const current = await fs.lstat(record.bundleDirectory)
        if (current.isSymbolicLink() || !current.isDirectory()) throw new ApiError(409, 'target_changed')
        const fresh = await this.ctx.fs.stat(record.fsTarget)
        if (!fresh || String(fresh.version) !== record.version) throw new ApiError(409, 'conflict')
        const trashRoot = path.join(path.dirname(context.root), '.skill-manager-trash')
        await fs.mkdir(trashRoot, { recursive: true })
        const destination = path.join(trashRoot, `${Date.now()}-${randomUUID()}-${folder}`)
        try {
          await fs.rename(record.bundleDirectory, destination)
        } catch (error) {
          if (error && typeof error === 'object' && (error.code === 'EPERM' || error.code === 'EBUSY' || error.code === 'EACCES')) {
            throw new ApiError(409, 'file_in_use')
          }
          throw error
        }
        let warning
        try {
          await fs.rm(destination, { recursive: true, force: true, maxRetries: 2 })
          await fs.rmdir(trashRoot).catch(() => undefined)
        } catch {
          warning = 'trash_cleanup_failed'
        }
        return { deleted: true, ...(warning ? { warning } : {}) }
      }

      try {
        await this.ctx.fs.deleteFile(record.fsTarget, { version: record.version }, undefined, {
          mode: 'danger-full-access',
          workspaceRoot: context.root,
        })
      } catch (error) {
        throw mapKnownError(error, this.ctx.logger)
      }
      return { deleted: true }
    })
  }

  async handleAction(action, request) {
    switch (action) {
      case 'state': return this.state(request)
      case 'item': return this.item(request)
      case 'create': return this.create(request)
      case 'save': return this.save(request)
      case 'saveRaw': return this.saveRaw(request)
      case 'rename': return this.rename(request)
      case 'delete': return this.remove(request)
      case 'export': return this.exportSkill(request)
      case 'import': return this.importSkill(request)
      case 'resource': return this.resource(request)
      case 'resourceSave': return this.saveResource(request)
      case 'resourceDelete': return this.deleteResource(request)
      default: throw new ApiError(404, 'unknown_action')
    }
  }
}

export function apply(ctx) {
  const service = new SkillManagerService(ctx)
  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: API_PREFIX,
    async handler(req, res, peer) {
      try {
        if (!peer || peer.principal?.kind !== 'owner') {
          throw new ApiError(403, 'local_owner_only')
        }
        if (req.method !== 'POST') {
          res.setHeader('Allow', 'POST')
          throw new ApiError(405, 'method_not_allowed')
        }
        const contentType = String(req.headers['content-type'] ?? '')
        if (!contentType.toLowerCase().startsWith('application/json')) throw new ApiError(415, 'json_required')
        const url = new URL(req.url ?? '/', 'http://skill-manager.local')
        if (!url.pathname.startsWith(`${API_PREFIX}/`)) throw new ApiError(404, 'unknown_action')
        const action = url.pathname.slice(API_PREFIX.length + 1)
        if (!API_ACTIONS.has(action)) throw new ApiError(404, 'unknown_action')
        const body = await readJsonBody(req)
        const result = await service.handleAction(action, body)
        successResponse(res, result)
      } catch (error) {
        const mapped = mapKnownError(error, ctx.logger)
        errorResponse(res, mapped.status, mapped.code, mapped.detail)
      }
    },
  }))
}
