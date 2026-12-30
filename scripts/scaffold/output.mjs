import fs from 'node:fs'
import path from 'node:path'

export class ScaffoldError extends Error {
  constructor(message, usage = false) {
    super(message)
    this.usage = usage
  }
}

export const isInside = (parent, child) => {
  const relative = path.relative(parent, child)
  return relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)
}

const lstat = target => fs.lstatSync(target, { throwIfNoEntry: false })
const sameEntry = (a, b) => a.dev === b.dev && a.ino === b.ino

/** Accept only a path that does not exist yet or an existing empty directory. */
export function inspectTarget(target) {
  let stat
  try {
    stat = lstat(target)
  } catch (error) {
    if (error.code === 'ENOTDIR') throw new ScaffoldError(`Cannot create "${target}": a parent path is not a directory.`)
    throw error
  }
  if (!stat) return undefined
  const hint = 'Choose a new or empty directory.'
  if (stat.isSymbolicLink()) throw new ScaffoldError(`Target "${target}" is a symbolic link. ${hint}`)
  if (!stat.isDirectory()) throw new ScaffoldError(`Target "${target}" already exists and is not a directory. ${hint}`)
  if (fs.readdirSync(target).length) throw new ScaffoldError(`Target directory "${target}" is not empty. ${hint}`)
  return stat
}

/** Remove only entries created by this run, newest first. Never recursive. */
function rollback(created) {
  return created.reverse().filter(({ file, directory, stat }) => {
    try {
      const current = lstat(file)
      if (current && !current.isSymbolicLink() && sameEntry(current, stat)) {
        if (directory) fs.rmdirSync(file)
        else fs.unlinkSync(file)
      }
      return false
    } catch {
      return true
    }
  }).map(({ file }) => file)
}

/** Write a Map of posix path -> content. Never overwrites; rolls back on failure. */
export function writeProject(target, files) {
  const existing = inspectTarget(target)
  const created = []
  const known = new Set([target])

  const makeDirectory = (file) => {
    fs.mkdirSync(file)
    created.push({ file, directory: true, stat: fs.lstatSync(file) })
    known.add(file)
  }
  const ensureDirectory = (directory) => {
    if (known.has(directory)) return
    ensureDirectory(path.dirname(directory))
    makeDirectory(directory)
  }

  try {
    if (!existing) {
      const missing = []
      for (let directory = target; !lstat(directory); directory = path.dirname(directory)) missing.unshift(directory)
      if (!missing.length) throw new ScaffoldError(`Target "${target}" was created by another process.`)
      const parent = path.dirname(missing[0])
      if (!fs.statSync(parent, { throwIfNoEntry: false })?.isDirectory()) {
        throw new ScaffoldError(`Cannot create "${target}": "${parent}" is not a directory.`)
      }
      missing.forEach(makeDirectory)
    }

    for (const [name, content] of files) {
      const file = path.resolve(target, name)
      if (file === target || !isInside(target, file)) {
        throw new ScaffoldError(`Refusing to write outside the target directory: "${name}".`)
      }
      ensureDirectory(path.dirname(file))
      // 'wx' fails if anything already exists here, including a dangling symlink.
      const fd = fs.openSync(file, 'wx')
      try {
        created.push({ file, stat: fs.fstatSync(fd) })
        fs.writeFileSync(fd, content)
      } finally {
        fs.closeSync(fd)
      }
    }
  } catch (error) {
    const leftovers = rollback(created)
    const reason = error instanceof ScaffoldError ? error.message : `Failed to write project files: ${error.message}`
    throw new ScaffoldError(`${reason} ${leftovers.length
      ? `Some generated paths were left in place: ${leftovers.join(', ')}`
      : 'No generated files were left behind.'}`)
  }
}
