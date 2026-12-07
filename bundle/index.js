import { spawn } from 'node:child_process'
import { mkdirSync, existsSync } from 'node:fs'
import { createConnection } from 'node:net'
import Schema from '@deepseek-ai/schemastery'
import { dshHomePath } from '@deepseek-ai/dsh-home-paths'

export const inject = []

export const Config = Schema.object({
  enabled: Schema.boolean().default(false).description('Start the local Dolt server with this profile'),
  sqlPort: Schema.number().default(3306).description('MySQL-compatible listener port'),
  mcpPort: Schema.number().default(7007).description('Dolt built-in MCP endpoint port (bound to 127.0.0.1)'),
  dataDir: Schema.string().default('').description('Repository directory; empty means <DSH home>/memel/memdb'),
})

// Kept out of the schema default so it resolves against this machine's DSH home.
function resolveDataDir(configured) {
  const value = String(configured || '').trim()
  return value === '' ? dshHomePath('memel', 'memdb') : value
}

const TABLE_DDL = 'create table if not exists memories (' +
  'id int primary key auto_increment, ' +
  'content varchar(4000) not null, ' +
  'tags varchar(500), ' +
  'created_at datetime default current_timestamp)'

function probePort(port) {
  return new Promise((resolve) => {
    const sock = createConnection({ host: '127.0.0.1', port })
    const done = (ok) => { sock.destroy(); resolve(ok) }
    sock.setTimeout(500)
    sock.once('connect', () => done(true))
    sock.once('error', () => done(false))
    sock.once('timeout', () => done(false))
  })
}

function run(cmd, args, cwd) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] })
    let out = ''
    let err = ''
    child.stdout.on('data', (c) => { out += c })
    child.stderr.on('data', (c) => { err += c })
    child.once('error', (e) => resolve({ code: -1, out: '', err: String(e.message) }))
    child.once('exit', (code) => resolve({ code, out, err }))
  })
}

// One SQL statement against the repository; rows come back as JSON objects.
async function sql(cwd, statement) {
  const res = await run('dolt', ['sql', '-q', statement, '-r', 'json'], cwd)
  if (res.code !== 0) throw new Error((res.err || res.out || 'dolt sql failed').trim().split('\n')[0])
  const text = res.out.trim()
  if (text === '') return []
  let parsed
  try { parsed = JSON.parse(text) } catch { return [] }
  if (Array.isArray(parsed)) return parsed.flatMap((x) => (x && x.rows) || [])
  if (parsed && Array.isArray(parsed.rows)) return parsed.rows
  return []
}

async function commit(cwd, message) {
  await run('dolt', ['add', 'memories'], cwd)
  const res = await run('dolt', ['commit', '-m', message], cwd)
  // "nothing to commit" is not an error for the caller.
  if (res.code !== 0 && !/nothing to commit|no changes/i.test(res.out + res.err)) {
    throw new Error((res.err || res.out).trim().split('\n')[0])
  }
}

// 坑：dolt 全局没配 user.name/user.email 时 init 静默失败，下一句 SQL 误报 "no database selected"（2026-12-07）
// why：插件假定 dolt 身份已配好；新装/便携环境上 dolt init 因 empty ident 直接失败，返回值被旧码丢弃
// how：init 显式传 --name/--email（全局有则用全局，否则插件默认身份）并检查退出码
// → 再次出现则升级为 lint 规则
async function resolveIdentity() {
  const name = (await run('dolt', ['config', '--global', '--get', 'user.name'])).out.trim()
  const email = (await run('dolt', ['config', '--global', '--get', 'user.email'])).out.trim()
  return { name: name || 'DSH memeL', email: email || 'memel@dsh.local' }
}

async function ensureRepo(cwd) {
  if (!existsSync(`${cwd}/.dolt`)) {
    mkdirSync(cwd, { recursive: true })
    const who = await resolveIdentity()
    const init = await run('dolt', ['init', '--name', who.name, '--email', who.email], cwd)
    if (init.code !== 0) {
      throw new Error(`dolt init failed: ${(init.err || init.out || 'unknown error').trim().split('\n')[0]}`)
    }
    await sql(cwd, TABLE_DDL)
    await commit(cwd, 'init memories schema')
    return
  }
  await sql(cwd, TABLE_DDL)
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', (c) => chunks.push(c))
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    req.on('error', reject)
  })
}

function sendJson(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(value))
}

function quote(value) {
  return "'" + String(value).replace(/\\/g, '\\\\').replace(/'/g, "''") + "'"
}

export function apply(ctx, config) {
  const state = { running: false, child: null, error: '' }
  const dataDir = resolveDataDir(config.dataDir)
  let stopped = false

  async function start() {
    // 坑：apply 里是 void start()，抛出的 rejection 会被宿主 installFailLoud 当 fatal load failure 直接 exit(1)（2026-12-07）
    // why：DSH 把插件启动期的 unhandledRejection 视为致命加载失败，一个插件出错能拖死整个应用
    // how：start 内部全部 try/catch 落 state.error，永远不向外抛；新增启动期逻辑必须放进这个 try
    // → 再次出现则升级为 lint 规则
    try {
      await ensureRepo(dataDir)
      if (!config.enabled) { state.error = 'disabled'; return }
      if (await probePort(config.mcpPort)) {
        state.error = `port ${config.mcpPort} already in use`
        return
      }
      state.child = spawn('dolt', [
        'sql-server', '--host', '127.0.0.1', '--port', String(config.sqlPort),
        '--mcp-port', String(config.mcpPort), '--mcp-host', '127.0.0.1',
        '--mcp-user', 'root',
      ], { cwd: dataDir, stdio: 'ignore' })
      state.child.once('error', (e) => { state.error = String(e.message); state.running = false })
      state.child.once('exit', () => { if (!stopped) { state.running = false; state.error = 'dolt exited' } })
      for (let i = 0; i < 20; i++) {
        if (await probePort(config.mcpPort)) { state.running = true; state.error = ''; return }
        await new Promise((r) => setTimeout(r, 250))
      }
      state.error = `MCP port ${config.mcpPort} not listening`
    } catch (e) {
      state.error = String((e && e.message) || e)
      state.running = false
    }
  }

  void start()

  ctx.effect(() => () => {
    stopped = true
    if (state.child && !state.child.killed) {
      state.child.kill('SIGTERM')
      state.running = false
    }
  })

  ctx.inject(['webServer', 'configEditor'], (sctx) => {
    sctx.effect(() => {
      const dir = dataDir

      // Every mutation commits, so the memory table always matches a Dolt commit.
      const routes = [
        {
          kind: 'exact', path: '/memel/config',
          handler(req, res) {
            if (req.method !== 'GET') { res.writeHead(405); res.end(); return }
            sendJson(res, 200, {
              value: {
                enabled: config.enabled === true,
                sqlPort: config.sqlPort,
                mcpPort: config.mcpPort,
                dataDir: dir,
              },
              runtime: { running: state.running, error: state.error },
            })
          },
        },
        {
          kind: 'exact', path: '/memel/config/save',
          async handler(req, res) {
            if (req.method !== 'POST') { res.writeHead(405); res.end(); return }
            try {
              const body = JSON.parse((await readBody(req)) || '{}')
              const entry = ctx.fiber.entry
              const editor = sctx.get('configEditor')
              if (entry === undefined || editor === undefined) {
                sendJson(res, 500, { ok: false, error: 'Configuration cannot be saved in this profile' })
                return
              }
              const next = {
                enabled: body.enabled === true,
                sqlPort: Number(body.sqlPort),
                mcpPort: Number(body.mcpPort),
                dataDir: String(body.dataDir || '').trim(),
              }
              await editor.edit(entry, () => next)
              sendJson(res, 200, { ok: true })
            } catch (e) {
              sendJson(res, 500, { ok: false, error: String((e && e.message) || e) })
            }
          },
        },
        {
          kind: 'exact', path: '/memel/memories',
          async handler(req, res) {
            try {
              if (req.method === 'GET') {
                const url = new URL(req.url, 'http://x')
                const q = (url.searchParams.get('q') || '').trim()
                const tag = (url.searchParams.get('tag') || '').trim()
                const where = []
                if (q !== '') where.push(`content like ${quote('%' + q + '%')}`)
                if (tag !== '') where.push(`tags like ${quote('%' + tag + '%')}`)
                const clause = where.length ? ` where ${where.join(' and ')}` : ''
                const rows = await sql(dir, `select id, content, tags, created_at from memories${clause} order by id desc limit 500`)
                const totals = await sql(dir, 'select count(*) as n from memories')
                sendJson(res, 200, { rows, total: Number(totals[0]?.n ?? 0) })
                return
              }
              const body = JSON.parse((await readBody(req)) || '{}')
              if (req.method === 'POST') {
                const content = String(body.content || '').trim()
                if (content === '') { sendJson(res, 400, { ok: false, error: 'content is required' }); return }
                const tags = String(body.tags || '').trim()
                await sql(dir, `insert into memories (content, tags) values (${quote(content)}, ${tags === '' ? 'null' : quote(tags)})`)
                await commit(dir, `memory: ${content.slice(0, 60)}`)
                sendJson(res, 200, { ok: true })
                return
              }
              if (req.method === 'DELETE') {
                const id = Number(body.id)
                if (!Number.isInteger(id)) { sendJson(res, 400, { ok: false, error: 'id is required' }); return }
                const existing = await sql(dir, `select content from memories where id = ${id}`)
                if (existing.length === 0) { sendJson(res, 404, { ok: false, error: `memory ${id} not found` }); return }
                await sql(dir, `delete from memories where id = ${id}`)
                await commit(dir, `remove memory ${id}`)
                sendJson(res, 200, { ok: true })
                return
              }
              res.writeHead(405); res.end()
            } catch (e) {
              sendJson(res, 500, { ok: false, error: String((e && e.message) || e) })
            }
          },
        },
        {
          kind: 'exact', path: '/memel/branches',
          async handler(req, res) {
            try {
              if (req.method === 'GET') {
                const rows = await sql(dir, 'select name, hash, latest_commit_message, latest_commit_date, dirty from dolt_branches')
                const current = await sql(dir, 'select active_branch() as name')
                sendJson(res, 200, { rows, current: current[0]?.name ?? '' })
                return
              }
              const body = JSON.parse((await readBody(req)) || '{}')
              const name = String(body.name || '').trim()
              if (name === '') { sendJson(res, 400, { ok: false, error: 'branch name is required' }); return }
              const res2 = await run('dolt', ['branch', name], dir)
              if (res2.code !== 0) { sendJson(res, 500, { ok: false, error: (res2.err || res2.out).trim() }); return }
              sendJson(res, 200, { ok: true })
            } catch (e) {
              sendJson(res, 500, { ok: false, error: String((e && e.message) || e) })
            }
          },
        },
        {
          kind: 'exact', path: '/memel/checkout',
          async handler(req, res) {
            if (req.method !== 'POST') { res.writeHead(405); res.end(); return }
            try {
              const body = JSON.parse((await readBody(req)) || '{}')
              const name = String(body.name || '').trim()
              const out = await run('dolt', ['checkout', name], dir)
              if (out.code !== 0) { sendJson(res, 500, { ok: false, error: (out.err || out.out).trim() }); return }
              sendJson(res, 200, { ok: true })
            } catch (e) {
              sendJson(res, 500, { ok: false, error: String((e && e.message) || e) })
            }
          },
        },
        {
          kind: 'exact', path: '/memel/commits',
          async handler(req, res) {
            if (req.method !== 'GET') { res.writeHead(405); res.end(); return }
            try {
              const rows = await sql(dir, 'select commit_hash, committer, date, message from dolt_log order by commit_order desc limit 100')
              sendJson(res, 200, { rows })
            } catch (e) {
              sendJson(res, 500, { ok: false, error: String((e && e.message) || e) })
            }
          },
        },
        {
          kind: 'exact', path: '/memel/commit',
          async handler(req, res) {
            if (req.method !== 'POST') { res.writeHead(405); res.end(); return }
            try {
              const body = JSON.parse((await readBody(req)) || '{}')
              const message = String(body.message || '').trim() || 'manual commit'
              await commit(dir, message)
              sendJson(res, 200, { ok: true })
            } catch (e) {
              sendJson(res, 500, { ok: false, error: String((e && e.message) || e) })
            }
          },
        },
        {
          kind: 'exact', path: '/memel/diff',
          async handler(req, res) {
            if (req.method !== 'GET') { res.writeHead(405); res.end(); return }
            try {
              const url = new URL(req.url, 'http://x')
              const from = url.searchParams.get('from')
              const to = url.searchParams.get('to')
              const out = from && to
                ? await run('dolt', ['diff', from, to, 'memories'], dir)
                : await run('dolt', ['diff', 'memories'], dir)
              sendJson(res, 200, { text: (out.out || out.err || '').trim() })
            } catch (e) {
              sendJson(res, 500, { ok: false, error: String((e && e.message) || e) })
            }
          },
        },
      ]

      const disposers = routes.map((route) => sctx.get('webServer').register(route))
      return () => { for (const dispose of disposers) dispose() }
    }, 'memel: memory bridge')
  })
}
