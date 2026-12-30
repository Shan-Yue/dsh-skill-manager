import fs from 'node:fs/promises'
import path from 'node:path'
import { Document, isMap, parseDocument } from 'yaml'

export const NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const MAX_SKILL_BYTES = 1024 * 1024
export const MAX_NAME_LENGTH = 80
export const MAX_TEXT_LENGTH = 4000
export const MAX_RESOURCE_EDIT_BYTES = 256 * 1024

const BOOLEAN_VALUES = new Map([
  ['true', true], ['yes', true], ['on', true], ['1', true],
  ['false', false], ['no', false], ['off', false], ['0', false],
])

export class SkillInputError extends Error {
  constructor(code, detail) {
    super(code)
    this.name = 'SkillInputError'
    this.code = code
    this.detail = detail
  }
}

function fail(code, detail) {
  return { ok: false, code, ...(detail === undefined ? {} : { detail }) }
}

function parseBoolean(value, code) {
  if (value === undefined) return undefined
  if (typeof value === 'boolean') return value
  if (value === 1 || value === 0) return value === 1
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase()
    if (BOOLEAN_VALUES.has(normalized)) return BOOLEAN_VALUES.get(normalized)
  }
  throw new SkillInputError(code)
}

export function validateSkillName(name) {
  if (typeof name !== 'string' || name.length === 0) throw new SkillInputError('missing_name')
  if (name.length > MAX_NAME_LENGTH || !NAME_PATTERN.test(name)) throw new SkillInputError('invalid_name')
  return name
}

function validateText(value, { required, code }) {
  if (value === undefined || value === null) {
    if (required) throw new SkillInputError(code)
    return ''
  }
  if (typeof value !== 'string') throw new SkillInputError(code)
  const normalized = value.trim()
  if (required && normalized.length === 0) throw new SkillInputError(code)
  if (normalized.length > MAX_TEXT_LENGTH) throw new SkillInputError(code)
  return normalized
}

/**
 * Validate and normalize the fields accepted by the structured editor.
 * Unknown frontmatter is deliberately not part of this shape.
 */
export function normalizeFields(input, { requireName = true } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new SkillInputError('invalid_input')
  const name = requireName ? validateSkillName(input.name) : undefined
  const description = validateText(input.description, { required: true, code: 'invalid_description' })
  const whenToUse = validateText(input.whenToUse, { required: false, code: 'invalid_when_to_use' })
  const modelRaw = parseBoolean(input.modelInvocable, 'invalid_model_invocable')
  const userRaw = parseBoolean(input.userInvocable, 'invalid_user_invocable')
  if (input.body !== undefined && typeof input.body !== 'string') throw new SkillInputError('invalid_body')
  if (input.body !== undefined && Buffer.byteLength(input.body, 'utf8') > MAX_SKILL_BYTES) {
    throw new SkillInputError('file_too_large')
  }
  return {
    ...(requireName ? { name } : {}),
    description,
    whenToUse,
    modelInvocable: modelRaw ?? true,
    userInvocable: userRaw ?? true,
    body: (input.body ?? '').replace(/\r\n/g, '\n'),
  }
}

export function tryNormalizeFields(input, options) {
  try {
    return { ok: true, value: normalizeFields(input, options) }
  } catch (error) {
    if (error instanceof SkillInputError) return fail(error.code)
    throw error
  }
}

/**
 * Parse one SKILL.md or flat Markdown skill. The returned `doc` is the live
 * YAML document used when saving so unknown keys and comments survive edits.
 */
export function parseSkillText(content) {
  if (typeof content !== 'string') return fail('invalid_file')
  if (Buffer.byteLength(content, 'utf8') > MAX_SKILL_BYTES) return fail('file_too_large')

  const eol = content.includes('\r\n') ? '\r\n' : '\n'
  const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n')
  const lines = normalized.split('\n')
  if (lines[0] !== '---') return fail('missing_frontmatter')
  let end = -1
  for (let index = 1; index < lines.length; index += 1) {
    if (lines[index] === '---') {
      end = index
      break
    }
  }
  if (end < 0) return fail('unclosed_frontmatter')

  const yamlText = lines.slice(1, end).join('\n')
  const body = lines.slice(end + 1).join('\n')
  let doc
  try {
    doc = parseDocument(yamlText, { prettyErrors: false, strict: true })
  } catch (error) {
    return fail('yaml_invalid', error instanceof Error ? error.message : undefined)
  }
  if (doc.errors.length > 0) return fail('yaml_invalid', doc.errors[0].message)
  if (doc.contents !== null && doc.contents !== undefined && !isMap(doc.contents)) {
    return fail('frontmatter_not_map')
  }

  try {
    const name = validateSkillName(doc.get('name'))
    const rawDescription = doc.get('description')
    if (typeof rawDescription !== 'string' || rawDescription.trim().length === 0) {
      throw new SkillInputError('invalid_description')
    }
    if (rawDescription.trim().length > MAX_TEXT_LENGTH) throw new SkillInputError('invalid_description')
    const rawWhenToUse = doc.get('whenToUse')
    if (rawWhenToUse !== undefined && typeof rawWhenToUse !== 'string') {
      throw new SkillInputError('invalid_when_to_use')
    }
    const whenToUse = typeof rawWhenToUse === 'string' ? rawWhenToUse.trim() : ''
    if (whenToUse.length > MAX_TEXT_LENGTH) throw new SkillInputError('invalid_when_to_use')
    const disableModel = parseBoolean(doc.get('disable-model-invocation'), 'invalid_disable_model_invocation')
    const userInvocable = parseBoolean(doc.get('user-invocable'), 'invalid_user_invocable')
    return {
      ok: true,
      value: {
        name,
        description: rawDescription.trim(),
        whenToUse,
        modelInvocable: disableModel === undefined ? true : !disableModel,
        userInvocable: userInvocable === undefined ? true : userInvocable,
        body,
        eol,
        doc,
      },
    }
  } catch (error) {
    if (error instanceof SkillInputError) return fail(error.code)
    throw error
  }
}

function formatWithDocument(doc, body, eol = '\n') {
  const yamlText = doc.toString({ lineWidth: 0 }).replace(/\r?\n/g, eol).replace(/\r?\n$/, '')
  const normalizedBody = body.replace(/\r\n/g, '\n').replace(/\n/g, eol)
  return `---${eol}${yamlText}${eol}---${eol}${normalizedBody}`
}

export function createSkillContent(input) {
  const fields = normalizeFields(input)
  const doc = new Document()
  doc.set('name', fields.name)
  doc.set('description', fields.description)
  if (fields.whenToUse) doc.set('whenToUse', fields.whenToUse)
  doc.set('disable-model-invocation', !fields.modelInvocable)
  doc.set('user-invocable', fields.userInvocable)
  return formatWithDocument(doc, fields.body)
}

/**
 * Update only the known fields of a valid skill. The body, unknown keys and
 * resource references stay in place; YAML comments are retained by `yaml`.
 */
export function updateSkillContent(original, input) {
  const parsed = parseSkillText(original)
  if (!parsed.ok) throw new SkillInputError(parsed.code, parsed.detail)
  const fields = normalizeFields({ ...input, name: parsed.value.name })
  const doc = parsed.value.doc
  doc.set('description', fields.description)
  if (fields.whenToUse) doc.set('whenToUse', fields.whenToUse)
  else doc.delete('whenToUse')
  doc.set('disable-model-invocation', !fields.modelInvocable)
  doc.set('user-invocable', fields.userInvocable)
  return formatWithDocument(doc, input.body ?? parsed.value.body, parsed.value.eol)
}

/**
 * Change only the frontmatter name. The instruction body, other fields,
 * comments, and the original line endings stay untouched.
 */
export function renameSkillContent(original, name) {
  validateSkillName(name)
  const parsed = parseSkillText(original)
  if (!parsed.ok) throw new SkillInputError(parsed.code, parsed.detail)
  const doc = parsed.value.doc
  doc.set('name', name)
  return formatWithDocument(doc, parsed.value.body, parsed.value.eol)
}

const WINDOWS_RESERVED_NAME = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i

/**
 * Accept one portable relative path for a file inside a skill package. Both
 * resource editing and ZIP import use this validator so a path that can be
 * imported can also be edited and exported again.
 */
export function validateSafeRelativePath(value, code = 'invalid_resource_path') {
  if (typeof value !== 'string' || value.length === 0 || value.length > 1024) throw new SkillInputError(code)
  if (value.includes('\\') || value.startsWith('/') || value.includes('\0')) throw new SkillInputError(code)
  for (const segment of value.split('/')) {
    if (segment === '' || segment === '.' || segment === '..') throw new SkillInputError(code)
    if (segment.length > 255 || /[<>:"|?*\u0000-\u001f]/.test(segment) || segment.startsWith(' ') || /[ .]$/.test(segment)) {
      throw new SkillInputError(code)
    }
    if (WINDOWS_RESERVED_NAME.test(segment)) throw new SkillInputError(code)
  }
  return value
}

async function readSkillFile(filePath, { topSymlink = false } = {}) {
  try {
    const info = await fs.lstat(filePath)
    const size = info.size
    if (size > MAX_SKILL_BYTES) {
      return {
        invalid: 'file_too_large',
        readOnlyReason: 'file_too_large',
        content: undefined,
        topSymlink,
      }
    }
    const content = await fs.readFile(filePath, 'utf8')
    return { invalid: undefined, readOnlyReason: topSymlink ? 'symlink' : undefined, content, topSymlink }
  } catch (error) {
    return {
      invalid: 'unreadable_skill',
      readOnlyReason: 'unreadable_skill',
      content: undefined,
      topSymlink,
      detail: error instanceof Error ? error.message : undefined,
    }
  }
}

function itemFromParsed({ rel, format, fallbackName, read, topSymlink }) {
  const sourceName = format === 'bundle' ? rel.split('/')[0].replace(/\.md$/, '') : rel.replace(/\.md$/, '')
  if (read.invalid) {
    return {
      id: encodeId(rel),
      rel,
      format,
      name: fallbackName || sourceName,
      displayName: fallbackName || sourceName,
      description: '',
      whenToUse: '',
      modelInvocable: true,
      userInvocable: true,
      invalid: read.invalid,
      detail: read.detail,
      readOnly: read.readOnlyReason !== undefined,
      readOnlyReason: read.readOnlyReason,
    }
  }
  const parsed = parseSkillText(read.content)
  if (!parsed.ok) {
    return {
      id: encodeId(rel),
      rel,
      format,
      name: fallbackName || sourceName,
      displayName: fallbackName || sourceName,
      description: '',
      whenToUse: '',
      modelInvocable: true,
      userInvocable: true,
      invalid: parsed.code,
      detail: parsed.detail,
      readOnly: read.readOnlyReason !== undefined,
      readOnlyReason: read.readOnlyReason,
    }
  }
  return {
    id: encodeId(rel),
    rel,
    format,
    name: parsed.value.name,
    displayName: parsed.value.name,
    description: parsed.value.description,
    whenToUse: parsed.value.whenToUse,
    modelInvocable: parsed.value.modelInvocable,
    userInvocable: parsed.value.userInvocable,
    invalid: undefined,
    readOnly: read.readOnlyReason !== undefined,
    readOnlyReason: read.readOnlyReason,
  }
}

/**
 * Enumerate the two skill layouts accepted by DSH at depth one. A missing root
 * is an empty library, not an error. Symbolic links are readable but never
 * offered as writable through this manager.
 */
export async function scanRoot(root) {
  let entries
  try {
    entries = await fs.readdir(root, { withFileTypes: true })
  } catch (error) {
    if (error && typeof error === 'object' && error.code === 'ENOENT') {
      return { exists: false, items: [] }
    }
    throw error
  }
  const items = []
  for (const entry of entries) {
    if (entry.name === '.system' || entry.name === '.skill-manager-trash' || entry.name.startsWith('.skill-manager-')) continue
    if (entry.name.startsWith('.')) continue
    const full = path.join(root, entry.name)
    if (entry.isFile()) {
      if (!entry.name.endsWith('.md')) continue
      const read = await readSkillFile(full)
      items.push(itemFromParsed({ rel: entry.name, format: 'flat', fallbackName: entry.name.slice(0, -3), read, topSymlink: false }))
      continue
    }
    if (entry.isSymbolicLink()) {
      let target
      try {
        target = await fs.stat(full)
      } catch {
        continue
      }
      if (target.isFile() && entry.name.endsWith('.md')) {
        const read = await readSkillFile(full, { topSymlink: true })
        items.push(itemFromParsed({ rel: entry.name, format: 'flat', fallbackName: entry.name.slice(0, -3), read, topSymlink: true }))
      } else if (target.isDirectory()) {
        const skillFile = path.join(full, 'SKILL.md')
        try {
          const fileInfo = await fs.stat(skillFile)
          if (!fileInfo.isFile()) continue
        } catch {
          continue
        }
        const read = await readSkillFile(skillFile, { topSymlink: true })
        items.push(itemFromParsed({
          rel: `${entry.name}/SKILL.md`,
          format: 'bundle',
          fallbackName: entry.name,
          read,
          topSymlink: true,
        }))
      }
      continue
    }
    if (!entry.isDirectory()) continue
    const skillFile = path.join(full, 'SKILL.md')
    let fileInfo
    let skillLink = false
    try {
      const linkInfo = await fs.lstat(skillFile)
      skillLink = linkInfo.isSymbolicLink()
      fileInfo = await fs.stat(skillFile)
    } catch {
      continue
    }
    if (!fileInfo.isFile()) continue
    const read = await readSkillFile(skillFile)
    if (skillLink) {
      read.readOnlyReason = 'symlink'
    }
    items.push(itemFromParsed({
      rel: `${entry.name}/SKILL.md`,
      format: 'bundle',
      fallbackName: entry.name,
      read,
      topSymlink: skillLink,
    }))
  }
  items.sort((a, b) => a.displayName.localeCompare(b.displayName) || a.rel.localeCompare(b.rel))
  return { exists: true, items }
}

/**
 * Count resources and find links without following them. The walk is bounded
 * so opening an accidentally huge package cannot stall the Host.
 */
export async function inspectBundle(directory, { limit = 1000 } = {}) {
  let seen = 0
  let resourceCount = 0
  let symlinks = false
  let truncated = false

  async function walk(current, depth) {
    let entries
    try {
      entries = await fs.readdir(current, { withFileTypes: true })
    } catch {
      truncated = true
      return
    }
    for (const entry of entries) {
      if (seen >= limit) {
        truncated = true
        return
      }
      seen += 1
      const full = path.join(current, entry.name)
      if (entry.isSymbolicLink()) {
        symlinks = true
        continue
      }
      if (entry.isDirectory()) {
        if (depth < 32) await walk(full, depth + 1)
        else truncated = true
      } else {
        if (!(depth === 0 && entry.name === 'SKILL.md')) resourceCount += 1
      }
    }
  }

  await walk(directory, 0)
  return { resourceCount, symlinks, truncated }
}

/**
 * List regular resource files for the resource editor. The root SKILL.md is
 * owned by the structured editor, symlinks are never followed or listed, and
 * the bounded walk keeps a huge package from stalling the Host.
 */
export async function listBundleResources(directory, { limit = 1000 } = {}) {
  let inspected = 0
  let symlinks = false
  let truncated = false
  const resources = []

  async function walk(current, depth, parent) {
    let entries
    try {
      entries = await fs.readdir(current, { withFileTypes: true })
    } catch {
      truncated = true
      return
    }
    entries.sort((left, right) => left.name.localeCompare(right.name))
    for (const entry of entries) {
      if (inspected >= limit) {
        truncated = true
        return
      }
      inspected += 1
      const full = path.join(current, entry.name)
      if (entry.isSymbolicLink()) {
        symlinks = true
        continue
      }
      if (entry.isDirectory()) {
        if (depth < 32) await walk(full, depth + 1, parent ? `${parent}/${entry.name}` : entry.name)
        else truncated = true
        continue
      }
      if (!entry.isFile()) continue
      if (parent === '' && entry.name === 'SKILL.md') continue
      try {
        const info = await fs.stat(full)
        if (!info.isFile()) continue
        resources.push({
          path: parent ? `${parent}/${entry.name}` : entry.name,
          size: info.size,
        })
      } catch {
        truncated = true
      }
    }
  }

  await walk(directory, 0, '')
  resources.sort((left, right) => left.path.localeCompare(right.path))
  return { resources, symlinks, truncated }
}

export function encodeId(rel) {
  return Buffer.from(rel, 'utf8').toString('base64url')
}

export function decodeId(id) {
  if (typeof id !== 'string' || id.length < 2 || id.length > 512 || !/^[A-Za-z0-9_-]+$/.test(id)) return null
  const rel = Buffer.from(id, 'base64url').toString('utf8')
  if (encodeId(rel) !== id || rel.includes('\0')) return null
  const parts = rel.split('/')
  if (parts.length === 1) {
    if (!parts[0].endsWith('.md') || parts[0] === '.md' || parts[0].includes('\\')) return null
    return rel
  }
  if (parts.length === 2 && parts[1] === 'SKILL.md' && parts[0] !== '' && parts[0] !== '.' && parts[0] !== '..' && !parts[0].includes('\\')) {
    return rel
  }
  return null
}

export function isKebab(name) {
  return typeof name === 'string' && NAME_PATTERN.test(name)
}
