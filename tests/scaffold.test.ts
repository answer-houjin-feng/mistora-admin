import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'

const repoRoot = fileURLToPath(new URL('..', import.meta.url))
const cli = path.join(repoRoot, 'scripts', 'create-mistora.mjs')
const patchFiles = ['patches/ant-design-vue.LICENSE', 'patches/ant-design-vue@4.2.6.patch']

const tempDir = () => fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mistora-scaffold-')))
const removeDir = (dir: string) => fs.rmSync(dir, { recursive: true, force: true })

function run(cwd: string, args: string[], script = cli) {
  const result = spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' })
  return { status: result.status, stdout: result.stdout, stderr: result.stderr }
}

function listFiles(dir: string, prefix = ''): string[] {
  return fs.readdirSync(path.join(dir, prefix), { withFileTypes: true }).flatMap((entry) => {
    const file = prefix ? `${prefix}/${entry.name}` : entry.name
    return entry.isDirectory() ? listFiles(dir, file) : [file]
  }).sort()
}

const read = (dir: string, file: string) => fs.readFileSync(path.join(dir, file), 'utf8')
const readJson = (dir: string, file = 'package.json') => JSON.parse(read(dir, file))

function expectSameBytes(dir: string, file: string) {
  expect(fs.readFileSync(path.join(dir, file)).equals(fs.readFileSync(path.join(repoRoot, file))), file).toBe(true)
}

function write(dir: string, file: string, content = 'private') {
  fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true })
  fs.writeFileSync(path.join(dir, file), content)
}

/** Every relative or `@/` import in the generated sources must resolve inside the project. */
function unresolvedImports(dir: string) {
  const files = new Set(listFiles(dir))
  const missing: string[] = []
  const patterns = [
    /^\s*(?:import|export)\b[^'"`;]*?\bfrom\s*['"]([^'"]+)['"]/gm,
    /^\s*import\s*['"]([^'"]+)['"]/gm,
    /\bimport\(\s*['"]([^'"]+)['"]/g,
    /<style[^>]*\ssrc="([^"]+)"/g,
    /@use\s+['"]([^'"]+)['"]/g,
  ]
  for (const file of files) {
    if (!/^(src|tests|e2e)\/.*\.(ts|vue|scss)$/.test(file)) continue
    const text = read(dir, file)
    for (const pattern of patterns) {
      for (const [, raw] of text.matchAll(pattern)) {
        const specifier = raw.replace(/[?#].*$/, '')
        const base = specifier.startsWith('@/')
          ? `src/${specifier.slice(2)}`
          : specifier.startsWith('.') ? path.posix.join(path.posix.dirname(file), specifier) : null
        if (!base) continue
        const partial = path.posix.join(path.posix.dirname(base), `_${path.posix.basename(base)}.scss`)
        const candidates = [base, `${base}.ts`, `${base}/index.ts`, `${base}.scss`, `${base}.d.ts`, partial, `${base}/_index.scss`]
        if (!candidates.some(candidate => files.has(candidate))) missing.push(`${file} -> ${specifier}`)
      }
    }
  }
  return missing
}

function expectCommonProject(dir: string, name: string) {
  for (const file of ['LICENSE', 'pnpm-lock.yaml', '.gitignore', 'tsconfig.json', 'playwright.config.ts', ...patchFiles]) {
    expectSameBytes(dir, file)
  }
  const source = readJson(repoRoot)
  const pkg = readJson(dir)
  expect(pkg.name).toBe(name)
  expect(pkg.private).toBe(true)
  expect(pkg.dependencies).toEqual(source.dependencies)
  expect(pkg.devDependencies).toEqual(source.devDependencies)
  expect(pkg.pnpm).toEqual(source.pnpm)

  const readme = read(dir, 'README.md')
  expect(readme).toContain(name)
  expect(readme).toContain('corepack pnpm install --frozen-lockfile')
  expect(readme).toContain('](./LICENSE)')
  for (const [, link] of readme.matchAll(/\]\(\.\/([^)]+)\)/g)) {
    expect(fs.existsSync(path.join(dir, link)), link).toBe(true)
  }
  // Every command and project path mentioned in the README must exist.
  for (const script of Object.keys(pkg.scripts)) expect(readme).toContain(`\`corepack pnpm ${script}\``)
  for (const [, script] of readme.matchAll(/corepack pnpm ([a-z][\w:]*)/g)) {
    if (!['install', 'exec', 'add', 'remove'].includes(script)) expect(pkg.scripts, script).toHaveProperty([script])
  }
  for (const [, file] of readme.matchAll(/`((?:src|tests|e2e|\.github)\/[^`*]*|vite\.config\.ts|index\.html)`/g)) {
    expect(fs.existsSync(path.join(dir, file)), file).toBe(true)
  }

  const files = listFiles(dir)
  expect(files.filter(file => /(^|\/)(\.git|node_modules|dist|scripts|templates|test-results)(\/|$)|\.tpl$|\.env|\.log$/.test(file))).toEqual([])
  expect(files).not.toContain('tests/scaffold.test.ts')
  expect(unresolvedImports(dir)).toEqual([])
}

describe('生成项目', () => {
  let workspace: string
  let admin: string
  let orders: string
  let adminOutput: ReturnType<typeof run>

  beforeAll(() => {
    workspace = tempDir()
    admin = path.join(workspace, 'my-admin')
    orders = path.join(workspace, 'my-shop')
    adminOutput = run(workspace, ['my-admin'])
    expect(run(workspace, ['my-shop', '--template', 'orders']).status).toBe(0)
  })
  afterAll(() => removeDir(workspace))

  it('在当前目录下生成项目并给出后续命令', () => {
    expect(adminOutput.status, adminOutput.stderr).toBe(0)
    expect(adminOutput.stdout).toContain(admin)
    expect(adminOutput.stdout).toContain('cd my-admin')
    expect(adminOutput.stdout).toContain('corepack pnpm install --frozen-lockfile')
    expect(adminOutput.stdout).toContain('corepack pnpm dev')
    expect(fs.readdirSync(workspace).sort()).toEqual(['my-admin', 'my-shop'])
  })

  it('默认生成完整 admin，保留源码、WASM 和原有测试', () => {
    expectCommonProject(admin, 'my-admin')
    expect(readJson(admin).scripts).toEqual(readJson(repoRoot).scripts)
    const expected = [
      'index.html', 'src/main.ts', 'src/App.vue', 'src/router/index.ts', 'src/layouts/AppShell.vue',
      'src/compute/sum.wasm', 'src/compute/sum.wat', 'vite.config.ts', '.github/workflows/ci.yml',
      ...['dashboard', 'orders', 'team', 'lab', 'components', 'settings', 'missing'].map(page => `src/pages/${page}/index.vue`),
      ...['MistRidge.vue', 'TrendChart.vue', 'insights.ts', 'metrics.ts', 'dashboard.scss',
        '_channels.scss', '_charts.scss', '_metrics.scss', '_orders.scss', '_overview.scss',
      ].map(name => `src/pages/dashboard/${name}`),
      ...['compute', 'dashboard', 'foundation', 'http', 'report', 'timing'].map(name => `tests/${name}.test.ts`),
      ...['dashboard', 'lab', 'shell', 'workspace'].map(name => `e2e/${name}.spec.ts`),
    ]
    for (const file of expected) expectSameBytes(admin, file)
  })

  it('orders 模板复用订单能力，只包含相关页面和测试', () => {
    expectCommonProject(orders, 'my-shop')
    for (const file of [
      'src/pages/orders/index.vue', 'src/stores/orders.ts', 'src/mock/orders.ts', 'src/models/order.ts',
      'src/utils/export.ts', 'src/stores/theme.ts', 'src/stores/notices.ts',
    ]) expectSameBytes(orders, file)

    const files = listFiles(orders)
    expect(files.filter(file => /^src\/pages\/[^/]+\/index\.vue$/.test(file)))
      .toEqual(['src/pages/missing/index.vue', 'src/pages/orders/index.vue'])
    expect(files.filter(file => /^(tests|e2e)\//.test(file)))
      .toEqual(['e2e/orders.spec.ts', 'tests/http.test.ts', 'tests/orders.test.ts'])
    expect(files.filter(file => /src\/(compute|pages\/(dashboard|team|lab|components|settings))\/|stores\/team/.test(file))).toEqual([])

    const scripts = readJson(orders).scripts
    expect(scripts).toMatchObject({ dev: expect.any(String), build: expect.any(String), test: expect.any(String) })
    expect(scripts['wasm:build']).toBeUndefined()

    // The shared Vite config is kept intact, with only chunk splitting added.
    const config = read(orders, 'vite.config.ts')
    expect(config).toContain('manualChunks')
    expect(config).not.toContain('chunkSizeWarningLimit')
    expect(config.replace(/\n {4}rollupOptions: \{[\s\S]*?\n {4}\},/, '')).toBe(read(repoRoot, 'vite.config.ts'))

    expect(read(orders, 'index.html')).toContain('<title>My Shop</title>')
    expect(read(orders, 'src/app.config.ts')).toContain("'My Shop'")
    expect(read(orders, 'src/router/index.ts')).toContain("path: '/'")
    expect(read(orders, 'src/layouts/AppShell.vue')).toContain('theme.toggleMode()')
    for (const file of files.filter(name => /\.(ts|vue|html|md|scss)$/.test(name))) {
      const text = read(orders, file)
      expect(text, file).not.toMatch(/<%\w+%>|Mistora Admin<\/title>/)
      expect(text, file).not.toMatch(/(?:src|href)=["']https?:|url\(["']?https?:/)
    }
  })
})

describe('命令行', () => {
  let workspace: string
  beforeEach(() => { workspace = tempDir() })
  afterEach(() => removeDir(workspace))

  it('--help 输出用法且不创建文件', () => {
    for (const flag of ['--help', '-h']) {
      const result = run(workspace, [flag])
      expect(result.status).toBe(0)
      expect(result.stdout).toContain('Usage:')
      expect(result.stdout).toContain('--template')
      expect(result.stdout).toContain('orders')
      expect(result.stdout).not.toMatch(/npm create|npx /)
    }
    expect(fs.readdirSync(workspace)).toEqual([])
  })

  it.each([
    [[], /Missing target directory/],
    [[''], /cannot be empty/],
    [['app', 'extra'], /Unexpected argument/],
    [['app', '--unknown'], /Unknown option "--unknown"/],
    [['app', '--force'], /Unknown option "--force"/],
    [['app', '--template'], /requires a value/],
    [['app', '--template='], /requires a value/],
    [['app', '--template', 'blog'], /Unknown template "blog"/],
    [['app', '--template', 'toString'], /Unknown template "toString"/],
    [['app', '-t', 'admin', '-t', 'orders'], /more than once/],
  ])('拒绝非法参数 %j', (args, message) => {
    const result = run(workspace, args)
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/^Error: /)
    expect(result.stderr).toMatch(message)
    expect(fs.readdirSync(workspace)).toEqual([])
  })

  it('相对路径以当前目录为准，并生成合法包名', () => {
    const cwd = path.join(workspace, 'cwd')
    fs.mkdirSync(cwd)
    const result = run(cwd, ['--template=orders', '../nested/My Shop!'])
    expect(result.status, result.stderr).toBe(0)
    const target = path.join(workspace, 'nested', 'My Shop!')
    expect(readJson(target).name).toBe('my-shop')
    expect(result.stdout).toContain(`cd '${path.join('..', 'nested', 'My Shop!')}'`)
    expect(fs.readdirSync(cwd)).toEqual([])
  })

  it.each([
    ['_.Hidden_App', 'hidden_app'],
    ['订单系统', 'orders-app'],
    ['vue', 'vue-app'],
    ['fs', 'fs-app'],
  ])('目录 %s 的包名为 %s', (directory, name) => {
    expect(run(workspace, [directory, '-t', 'orders']).status).toBe(0)
    expect(readJson(path.join(workspace, directory)).name).toBe(name)
  })

  it('可以写入已存在的空目录', () => {
    fs.mkdirSync(path.join(workspace, 'empty'))
    expect(run(workspace, ['empty', '-t', 'orders']).status).toBe(0)
    expect(readJson(path.join(workspace, 'empty')).name).toBe('empty')
  })

  it('拒绝已存在的文件', () => {
    write(workspace, 'taken', 'keep me')
    const result = run(workspace, ['taken'])
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/already exists/)
    expect(read(workspace, 'taken')).toBe('keep me')
    expect(run(workspace, ['taken/child']).status).toBe(1)
  })

  it('拒绝非空目录', () => {
    write(workspace, 'busy/.keep', 'keep me')
    const result = run(workspace, ['busy'])
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/not empty/)
    expect(fs.readdirSync(path.join(workspace, 'busy'))).toEqual(['.keep'])
  })

  it('拒绝符号链接，包括悬空链接', () => {
    const real = path.join(workspace, 'real')
    fs.mkdirSync(real)
    fs.symlinkSync(real, path.join(workspace, 'link'))
    fs.symlinkSync(path.join(workspace, 'nowhere'), path.join(workspace, 'dangling'))
    for (const target of ['link', 'link/', 'dangling']) {
      const result = run(workspace, [target])
      expect(result.status).toBe(1)
      expect(result.stderr).toMatch(/symbolic link/)
    }
    expect(fs.readdirSync(real)).toEqual([])
    expect(fs.lstatSync(path.join(workspace, 'dangling')).isSymbolicLink()).toBe(true)
    expect(fs.existsSync(path.join(workspace, 'nowhere'))).toBe(false)
  })

  it('写入中途失败时只清理本次创建的内容', () => {
    const writer = pathToFileURL(path.join(repoRoot, 'scripts', 'scaffold', 'output.mjs')).href
    const attempt = (target: string) => spawnSync(process.execPath, ['--input-type=module', '-e', `
      import fs from 'node:fs'
      import path from 'node:path'
      import { writeProject } from ${JSON.stringify(writer)}
      const target = ${JSON.stringify(target)}
      const files = new Map([['a.txt', 'a'], ['src/b.txt', 'b'], ['late.txt', 'c']])
      const entries = [...files]
      // Simulate a user file that appears while the project is being written.
      files[Symbol.iterator] = function* () {
        for (const entry of entries) {
          if (entry[0] === 'late.txt') fs.writeFileSync(path.join(target, 'late.txt'), 'user')
          yield entry
        }
      }
      try { writeProject(target, files) } catch (error) { console.error(error.message); process.exitCode = 1 }
    `], { encoding: 'utf8' })

    const existing = path.join(workspace, 'existing')
    fs.mkdirSync(existing)
    for (const target of [existing, path.join(workspace, 'fresh')]) {
      const result = attempt(target)
      expect(result.status).toBe(1)
      expect(result.stderr).toMatch(/Failed to write project files/)
      expect(listFiles(target)).toEqual(['late.txt'])
      expect(fs.readdirSync(target)).toEqual(['late.txt'])
      expect(read(target, 'late.txt')).toBe('user')
    }

    const failed = spawnSync(process.execPath, ['--input-type=module', '-e', `
      import { writeProject } from ${JSON.stringify(writer)}
      writeProject(${JSON.stringify(path.join(workspace, 'outer', 'inner'))}, new Map([['src/a.txt', 'a'], ['../escape.txt', 'x']]))
    `], { encoding: 'utf8' })
    expect(failed.status).not.toBe(0)
    expect(fs.readdirSync(workspace).sort()).toEqual(['existing', 'fresh'])
  })
})

describe('模板来源', () => {
  let workspace: string
  let source: string
  let sourceCli: string

  beforeEach(() => {
    workspace = tempDir()
    source = path.join(workspace, 'source')
    sourceCli = path.join(source, 'scripts', 'create-mistora.mjs')
    // A generated admin project plus the scaffold itself forms an isolated copy of the source.
    expect(run(workspace, ['source']).status).toBe(0)
    for (const dir of ['scripts', 'templates']) {
      fs.cpSync(path.join(repoRoot, dir), path.join(source, dir), { recursive: true })
    }
  })
  afterEach(() => removeDir(workspace))

  it('不复制清单之外的文件', () => {
    const strays = [
      '.env', '.env.local', '.npmrc', '.git/HEAD', 'debug.log', 'credentials.json', 'node_modules/x/index.js',
      'dist/index.html', 'src/.env', 'src/debug.log', 'src/credentials.json', 'src/untracked.ts',
      'src/pages/dashboard/credentials.ts', 'src/pages/dashboard/unused.ts', 'src/pages/orders/extra.ts',
      'templates/orders/stray.txt', 'tests/unrelated.test.ts', 'patches/extra.patch',
    ]
    for (const file of strays) write(source, file)
    for (const template of ['admin', 'orders']) {
      const result = run(workspace, [template, '-t', template], sourceCli)
      expect(result.status, result.stderr).toBe(0)
      const files = listFiles(path.join(workspace, template))
      expect(files.filter(file => strays.includes(file))).toEqual([])
    }
  })

  it('不带入同目录下形似概览页的未跟踪文件和测试', () => {
    const lookalikes: Record<string, string> = {
      'src/pages/dashboard/DashboardDraft.vue': `<script setup lang="ts">import './dashboard-local'</script>`,
      'src/pages/dashboard/dashboard-local.ts': 'export const draft = 1',
      'src/pages/dashboard/insights.backup.ts': `export * from './insights'`,
      'src/pages/dashboard/_dashboard-draft.scss': `@use './overview';`,
      'tests/dashboard-local.test.ts': `import { makeReport } from '@/pages/dashboard/metrics'`,
      'tests/report.draft.test.ts': `import { buildInsight } from '../src/pages/dashboard/insights'`,
      'e2e/dashboard-local.spec.ts': `// dashboard 经营概览\nimport './dashboard.spec'`,
    }
    for (const [file, content] of Object.entries(lookalikes)) write(source, file, content)
    // Even a reference from a listed file must not pull in unlisted files.
    fs.appendFileSync(path.join(source, 'src/pages/dashboard/metrics.ts'), `\n// import './dashboard-local'\n`)
    fs.appendFileSync(path.join(source, 'src/pages/dashboard/dashboard.scss'), `\n// @use './dashboard-draft';\n`)

    const result = run(workspace, ['out'], sourceCli)
    expect(result.status, result.stderr).toBe(0)
    const files = listFiles(path.join(workspace, 'out'))
    expect(files.filter(file => file in lookalikes)).toEqual([])
    expect(files).toEqual(listFiles(source).filter(file =>
      !(file in lookalikes) && !/^(scripts|templates)\//.test(file)))
  })

  it('拒绝写入模板源码目录', () => {
    const target = path.join(source, 'src', 'scaffold-should-not-exist')
    const result = run(workspace, [target], sourceCli)
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/inside the template source/)
    expect(fs.existsSync(target)).toBe(false)
  })

  it('清单中的概览页文件缺失时报错', () => {
    fs.rmSync(path.join(source, 'src/pages/dashboard/insights.ts'))
    const result = run(workspace, ['out'], sourceCli)
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/missing: "src\/pages\/dashboard\/insights\.ts"/)
    expect(fs.existsSync(path.join(workspace, 'out'))).toBe(false)
  })

  it('源文件缺失或是符号链接时报错，且不留下目录', () => {
    const file = path.join(source, 'LICENSE')
    fs.rmSync(file)
    let result = run(workspace, ['out'], sourceCli)
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/missing: "LICENSE"/)

    write(workspace, 'outside.txt')
    fs.symlinkSync(path.join(workspace, 'outside.txt'), file)
    result = run(workspace, ['out'], sourceCli)
    expect(result.status).toBe(1)
    expect(result.stderr).toMatch(/symbolic link/)
    expect(fs.existsSync(path.join(workspace, 'out'))).toBe(false)
  })
})
