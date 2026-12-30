import { unzipSync, zipSync } from 'fflate'
import { SkillInputError, parseSkillText, validateSafeRelativePath } from './skills.js'

export const MAX_ARCHIVE_BYTES = 24 * 1024 * 1024
export const MAX_ARCHIVE_UNCOMPRESSED_BYTES = 20 * 1024 * 1024
export const MAX_ARCHIVE_RESOURCES = 1000

function isJunkEntry(name) {
  if (name === '__MACOSX' || name.startsWith('__MACOSX/')) return true
  const base = name.split('/').pop()
  return base === '.DS_Store' || base === 'Thumbs.db' || base === 'desktop.ini'
}

function assertPortableEntries(entries) {
  const files = new Set()
  const directories = new Set()
  for (const entry of entries) {
    validateSafeRelativePath(entry.path, 'invalid_archive_path')
    const key = entry.path.toLowerCase()
    if (files.has(key) || directories.has(key)) throw new SkillInputError('duplicate_archive_path')
    files.add(key)
    const segments = entry.path.split('/')
    for (let index = 1; index < segments.length; index += 1) {
      const parent = segments.slice(0, index).join('/').toLowerCase()
      if (files.has(parent)) throw new SkillInputError('duplicate_archive_path')
      directories.add(parent)
    }
  }
}

/**
 * Read one self-contained skill package. Accepted shapes are a directory
 * package (SKILL.md at the archive root or inside one enclosing folder), and a
 * single Markdown file for a flat skill. Anything ambiguous is rejected
 * instead of importing only part of an archive.
 */
export function readSkillArchive(data) {
  const seen = new Set()
  let totalBytes = 0
  let fileCount = 0
  let unzipped
  try {
    unzipped = unzipSync(data, {
      filter(file) {
        if (file.name.endsWith('/')) return false
        if (isJunkEntry(file.name)) return false
        validateSafeRelativePath(file.name, 'invalid_archive_path')
        const key = file.name.toLowerCase()
        if (seen.has(key)) throw new SkillInputError('duplicate_archive_path')
        seen.add(key)
        fileCount += 1
        if (fileCount > MAX_ARCHIVE_RESOURCES + 1) throw new SkillInputError('archive_too_many_files')
        if (!Number.isSafeInteger(file.originalSize) || file.originalSize < 0) {
          throw new SkillInputError('invalid_archive')
        }
        totalBytes += file.originalSize
        if (totalBytes > MAX_ARCHIVE_UNCOMPRESSED_BYTES) throw new SkillInputError('archive_too_large')
        return true
      },
    })
  } catch (error) {
    if (error instanceof SkillInputError) throw error
    throw new SkillInputError('invalid_archive')
  }

  const entries = Object.entries(unzipped).map(([name, bytes]) => ({
    path: name,
    data: Buffer.from(bytes),
  }))
  if (entries.length === 0) throw new SkillInputError('missing_skill')
  assertPortableEntries(entries)

  const rootSkill = entries.find(entry => entry.path === 'SKILL.md')
  const nestedSkills = entries.filter((entry) => {
    const parts = entry.path.split('/')
    return parts.length === 2 && parts[1] === 'SKILL.md'
  })
  const candidates = [rootSkill, ...nestedSkills].filter(Boolean)
  if (candidates.length > 1) throw new SkillInputError('ambiguous_archive')

  let format
  let skillEntry
  let prefix = ''
  if (rootSkill) {
    format = 'bundle'
    skillEntry = rootSkill
  } else if (nestedSkills.length === 1) {
    format = 'bundle'
    skillEntry = nestedSkills[0]
    prefix = `${skillEntry.path.split('/')[0]}/`
    if (!entries.every(entry => entry.path.startsWith(prefix))) throw new SkillInputError('ambiguous_archive')
  } else if (entries.length === 1 && entries[0].path.endsWith('.md')) {
    format = 'flat'
    skillEntry = entries[0]
  } else {
    throw new SkillInputError('missing_skill')
  }

  const content = skillEntry.data.toString('utf8')
  const parsed = parseSkillText(content)
  if (!parsed.ok) throw new SkillInputError(parsed.code, parsed.detail)
  const resources = format === 'bundle'
    ? entries
      .filter(entry => entry !== skillEntry)
      .map(entry => ({
        path: prefix ? entry.path.slice(prefix.length) : entry.path,
        data: entry.data,
      }))
    : []

  return {
    format,
    name: parsed.value.name,
    description: parsed.value.description,
    content,
    resources,
    resourceCount: resources.length,
    totalBytes,
  }
}

/**
 * Build an export archive from normalized relative file paths. The same path,
 * count, and size limits as import keep every exported archive re-importable.
 */
export function createSkillZip(entries) {
  if (!Array.isArray(entries) || entries.length === 0 || entries.length > MAX_ARCHIVE_RESOURCES + 1) {
    throw new SkillInputError('archive_too_large')
  }
  const normalized = entries.map(entry => ({
    path: entry.path,
    data: Buffer.isBuffer(entry.data) ? entry.data : Buffer.from(entry.data),
  }))
  assertPortableEntries(normalized)
  let totalBytes = 0
  for (const entry of normalized) {
    totalBytes += entry.data.length
    if (totalBytes > MAX_ARCHIVE_UNCOMPRESSED_BYTES) throw new SkillInputError('archive_too_large')
  }
  const input = {}
  for (const entry of normalized) input[entry.path] = new Uint8Array(entry.data)
  let archive
  try {
    archive = zipSync(input, { level: 6 })
  } catch {
    throw new SkillInputError('archive_failed')
  }
  if (archive.byteLength > MAX_ARCHIVE_BYTES) throw new SkillInputError('archive_too_large')
  return Buffer.from(archive)
}

export function encodeArchiveBase64(archive) {
  return Buffer.from(archive).toString('base64')
}

export function decodeArchiveBase64(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length % 4 !== 0
    || !/^[A-Za-z0-9+/]*={0,2}$/.test(value)) {
    throw new SkillInputError('invalid_archive')
  }
  const data = Buffer.from(value, 'base64')
  if (data.length === 0 || data.length > MAX_ARCHIVE_BYTES || data.toString('base64') !== value) {
    throw new SkillInputError(data.length > MAX_ARCHIVE_BYTES ? 'archive_too_large' : 'invalid_archive')
  }
  return data
}
