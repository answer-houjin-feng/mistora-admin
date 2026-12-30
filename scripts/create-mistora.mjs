#!/usr/bin/env node
import fs from 'node:fs'
import { builtinModules } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defaultTemplate, templates } from './scaffold/manifest.mjs'
import { inspectTarget, isInside, ScaffoldError, writeProject } from './scaffold/output.mjs'

const scriptPath = fileURLToPath(import.meta.url)
const repoRoot = fs.realpathSync(path.dirname(path.dirname(scriptPath)))
const protectedDirs = ['.git', '.github', 'docs', 'e2e', 'node_modules', 'patches', 'public', 'scripts', 'src', 'templates', 'tests']
const available = `Available templates: ${Object.keys(templates).join(', ')}.`
const usageError = message => new ScaffoldError(message, true)

function shellQuote(value) {
  if (/^[\p{L}\p{N}_@%+=:,./-]+$/u.test(value)) return value
  return process.platform === 'win32' ? `"${value}"` : `'${value.replaceAll("'", "'\\''")}'`
}

function displayPath(absolute) {
  const relative = path.relative(process.cwd(), absolute) || '.'
  if (relative.startsWith(['..', '..', '..'].join(path.sep))) return absolute
  return relative.startsWith('-') ? `.${path.sep}${relative}` : relative
}

const command = `node ${shellQuote(displayPath(scriptPath))}`

function helpText() {
  const list = Object.entries(templates)
    .map(([name, { summary }]) => `  ${name.padEnd(8)} ${summary}${name === defaultTemplate ? ' (default)' : ''}`)
  return `Create a new Mistora project from this local repository.

Usage:
  ${command} <directory> [--template <name>]

Arguments:
  <directory>             Where to create the project, relative to the current
                          directory. Must be a new path or an empty directory.

Options:
  -t, --template <name>   Template to use (default: ${defaultTemplate})
  -h, --help              Show this help

Templates:
${list.join('\n')}

Examples:
  ${command} ../my-admin
  ${command} ../my-shop --template orders

Existing files, symbolic links and non-empty directories are never overwritten.
Project generation works offline and needs only Node.js 24.
`
}

function parseArgs(argv) {
  const end = argv.includes('--') ? argv.indexOf('--') : argv.length
  if (argv.slice(0, end).some(arg => arg === '--help' || arg === '-h')) return { help: true }
  let directory
  let template
  for (let index = 0; index < argv.length; index++) {
    const arg = argv[index]
    if (index === end) continue
    if (index < end && arg.startsWith('-') && arg !== '-') {
      const [, flag, inline] = /^([^=]*)(?:=(.*))?$/s.exec(arg)
      if (flag === '--force' || flag === '-f') throw usageError(`Unknown option "${arg}". Overwriting existing files is not supported.`)
      if (flag !== '--template' && flag !== '-t') throw usageError(`Unknown option "${arg}".`)
      if (template !== undefined) throw usageError('Option "--template" was given more than once.')
      template = inline ?? argv[++index]
      if (!template || template.startsWith('-')) throw usageError(`Option "--template" requires a value. ${available}`)
    } else if (directory !== undefined) {
      throw usageError(`Unexpected argument "${arg}". Provide exactly one target directory.`)
    } else {
      directory = arg
    }
  }
  if (directory === undefined) throw usageError('Missing target directory.')
  if (!directory.trim()) throw usageError('Target directory cannot be empty.')
  template ??= defaultTemplate
  if (!Object.hasOwn(templates, template)) throw usageError(`Unknown template "${template}". ${available}`)
  return { directory, template }
}

function assertOutsideTemplateSource(target) {
  // Resolve symlinks in the nearest existing ancestor.
  let ancestor = target
  while (!fs.existsSync(ancestor) && path.dirname(ancestor) !== ancestor) ancestor = path.dirname(ancestor)
  const resolved = path.join(fs.realpathSync(ancestor), path.relative(ancestor, target))
  if (!isInside(repoRoot, resolved)) return
  const top = path.relative(repoRoot, resolved).split(path.sep)[0].toLowerCase()
  if (!top || protectedDirs.includes(top)) {
    throw new ScaffoldError(`Cannot create a project inside the template source at "${target}". Choose a directory outside this repository.`)
  }
}

function toPackageName(directoryName, fallback, taken) {
  const trim = value => value.replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, '')
  const name = trim(trim(directoryName.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-').replace(/-{2,}/g, '-')).slice(0, 214))
  if (!name) return fallback
  // A name equal to a Node builtin or to one of its own dependencies breaks resolution.
  return ['node_modules', 'favicon.ico', ...builtinModules, ...taken].includes(name) ? `${name}-app` : name
}

// Letters, digits and spaces only, so the title is safe in HTML, TypeScript and Markdown.
function toAppTitle(directoryName, packageName) {
  const words = value => value.normalize('NFC').split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean)
  const parts = words(directoryName).length ? words(directoryName) : words(packageName)
  return Array.from(parts.map(word => word[0].toUpperCase() + word.slice(1)).join(' ')).slice(0, 48).join('').trim()
}

function readSource(file) {
  const full = path.join(repoRoot, file)
  const stat = fs.lstatSync(full, { throwIfNoEntry: false })
  if (!stat) throw new ScaffoldError(`Template source file is missing: "${file}". Check that the repository is complete.`)
  if (stat.isSymbolicLink() || fs.realpathSync(full) !== full) {
    throw new ScaffoldError(`Refusing to copy symbolic link in template source: "${file}".`)
  }
  if (!stat.isFile()) throw new ScaffoldError(`Template source path is not a regular file: "${file}".`)
  return fs.readFileSync(full)
}

/** Build the whole project in memory so source problems never touch the target. */
function buildProject({ files: listed, overlay, fallbackName, description, dropScripts = [], buildOptions }, directoryName) {
  const files = new Map(listed.map(file => [file, readSource(file)]))
  let pkg
  try {
    pkg = JSON.parse(files.get('package.json'))
  } catch {
    throw new ScaffoldError('Template source "package.json" is not valid JSON.')
  }
  for (const patch of Object.values(pkg.pnpm?.patchedDependencies ?? {})) {
    if (!files.has(patch)) throw new ScaffoldError(`Patch "${patch}" is not listed in the scaffold manifest.`)
  }

  const packageName = toPackageName(directoryName, fallbackName, Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }))
  const values = { packageName, appTitle: toAppTitle(directoryName, packageName) }
  Object.assign(pkg, { name: packageName, private: true }, description && { description })
  for (const script of dropScripts) delete pkg.scripts?.[script]
  files.set('package.json', `${JSON.stringify(pkg, null, 2)}\n`)

  if (buildOptions) {
    const config = files.get('vite.config.ts').toString()
    const anchor = '\n  build: {'
    if (!config.includes(anchor)) throw new ScaffoldError('Cannot find the "build" block in template source "vite.config.ts".')
    files.set('vite.config.ts', config.replace(anchor, () => anchor + buildOptions))
  }

  for (const [file, from] of Object.entries(overlay)) {
    files.set(file, readSource(from).toString().replace(/<%(\w+)%>/g, (match, key) => {
      if (!Object.hasOwn(values, key)) throw new ScaffoldError(`Unknown placeholder ${match} in "${from}".`)
      return values[key]
    }))
  }
  return { packageName, files }
}

try {
  const { help, directory, template } = parseArgs(process.argv.slice(2))
  if (help) {
    process.stdout.write(helpText())
  } else {
    const target = path.resolve(directory)
    assertOutsideTemplateSource(target)
    inspectTarget(target)
    const { packageName, files } = buildProject(templates[template], path.basename(target))
    writeProject(target, files)
    const cd = displayPath(target)
    process.stdout.write(`Created "${packageName}" from the "${template}" template in ${target} (${files.size} files).

Next steps:
${cd === '.' ? '' : `  cd ${shellQuote(cd)}\n`}  corepack pnpm install --frozen-lockfile
  corepack pnpm dev

The dev server starts at http://localhost:5173 by default. See README.md in the new project for more.
`)
  }
} catch (error) {
  if (error instanceof ScaffoldError) {
    process.stderr.write(`Error: ${error.message}\n${error.usage ? `Run "${command} --help" for usage.\n` : ''}`)
  } else {
    process.stderr.write(`Error: Could not create the project: ${error?.message ?? error}\n`)
  }
  process.exitCode = 1
}
