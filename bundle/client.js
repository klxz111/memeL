window.__ModuleLoader__.load({
  id: '@local/memel',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useState } = React

    const NS = 'memel'
    const COPY = {
      en: {
        runtime: 'Runtime',
        running: 'Running',
        stopped: 'Stopped',
        configTab: 'Memories',
        branchesTab: 'Branches',
        historyTab: 'History',
        settingsTab: 'Settings',
        search: 'Search memories…',
        filterTag: 'Filter by tag…',
        addPlaceholder: 'Write a memory, e.g. "OFM pin points at the local patched tgz"',
        add: 'Add memory',
        tags: 'Tags',
        remove: 'Remove',
        empty: 'No memories yet. Everything you add is committed to Dolt automatically.',
        noMatch: 'Nothing matches this filter.',
        total: '{n} memories',
        branches: 'Branches',
        current: 'current',
        newBranch: 'New branch',
        newBranchPlaceholder: 'Branch name',
        create: 'Create',
        switchTo: 'Switch',
        history: 'Commit history',
        noCommits: 'No commits yet.',
        diff: 'Diff',
        diffTitle: 'Working set diff',
        close: 'Close',
        enabled: 'Start Dolt with DSH',
        sqlPort: 'SQL port',
        mcpPort: 'MCP port',
        dataDir: 'Data directory',
        save: 'Save',
        saved: 'Saved — Dolt is restarting.',
        saveFailed: 'Save failed: {error}',
        hint: 'Memory data stays in the local Dolt repository. MCP binds to 127.0.0.1 only.',
        loadFailed: 'Could not reach the memory service: {error}',
        confirmRemove: 'Remove this memory? It stays in Dolt history and can be recovered.',
        added: 'Committed to Dolt.',
      },
      zh: {
        runtime: '运行状态',
        running: '运行中',
        stopped: '未启动',
        configTab: '记忆',
        branchesTab: '分支',
        historyTab: '历史',
        settingsTab: '设置',
        search: '搜索记忆…',
        filterTag: '按标签过滤…',
        addPlaceholder: '写一条记忆，例如「OFM pin 指向本地 patched tgz」',
        add: '添加记忆',
        tags: '标签',
        remove: '删除',
        empty: '还没有记忆。每次添加都会自动提交到 Dolt。',
        noMatch: '没有匹配的记录。',
        total: '共 {n} 条',
        branches: '分支',
        current: '当前',
        newBranch: '新建分支',
        newBranchPlaceholder: '分支名',
        create: '创建',
        switchTo: '切换',
        history: '提交历史',
        noCommits: '还没有提交。',
        diff: '差异',
        diffTitle: '工作区差异',
        close: '关闭',
        enabled: '随 DSH 启动 Dolt',
        sqlPort: 'SQL 端口',
        mcpPort: 'MCP 端口',
        dataDir: '数据目录',
        save: '保存',
        saved: '已保存，Dolt 正在重启。',
        saveFailed: '保存失败：{error}',
        hint: '记忆数据保存在本地 Dolt 仓库中，MCP 仅绑定 127.0.0.1。',
        loadFailed: '无法连接记忆服务：{error}',
        confirmRemove: '删除这条记忆？它会留在 Dolt 历史里，可以找回。',
        added: '已提交到 Dolt。',
      },
    }

    function translator() {
      let lang = 'en'
      try {
        const g = window.document?.documentElement?.lang || ''
        if (g.toLowerCase().startsWith('zh')) lang = 'zh'
      } catch (_) { /* ignore */ }
      return (key, vars) => {
        let s = (COPY[lang] || COPY.en)[key] || COPY.en[key] || key
        if (vars) for (const k of Object.keys(vars)) s = s.replace(`{${k}}`, String(vars[k]))
        return s
      }
    }

    const T = {
      panel: { display: 'flex', flexDirection: 'column', gap: '16px' },
      statusRow: {
        display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap',
        padding: '10px 14px', borderRadius: '10px',
        background: 'var(--dsw-alias-bg-layer-1)',
        border: '1px solid var(--dsw-alias-border-l1)',
      },
      dot: (on) => ({
        width: '8px', height: '8px', borderRadius: '50%', flex: '0 0 auto',
        background: on ? 'var(--dsw-alias-state-success-primary)' : 'var(--dsw-alias-label-tertiary)',
      }),
      statusText: { fontWeight: 500, color: 'var(--dsw-alias-label-primary)' },
      statusMeta: { color: 'var(--dsw-alias-label-tertiary)', fontSize: '12px', marginLeft: 'auto', display: 'flex', gap: '14px' },
      tabs: { display: 'flex', gap: '4px', borderBottom: '1px solid var(--dsw-alias-border-l1)' },
      tab: (active) => ({
        padding: '8px 14px', cursor: 'pointer', fontSize: '13px', fontFamily: 'inherit',
        background: 'transparent', border: 'none',
        borderBottom: '2px solid ' + (active ? 'var(--dsw-alias-accent)' : 'transparent'),
        color: active ? 'var(--dsw-alias-label-primary)' : 'var(--dsw-alias-label-secondary)',
        fontWeight: active ? 600 : 400, marginBottom: '-1px',
      }),
      toolbar: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' },
      input: {
        padding: '7px 10px', fontFamily: 'inherit', fontSize: '13px',
        color: 'var(--dsw-alias-label-primary)',
        background: 'var(--dsw-alias-bg-layer-1)',
        border: '1px solid var(--dsw-alias-border-l2)',
        borderRadius: '7px', outline: 'none',
      },
      grow: { flex: '1 1 220px', minWidth: '160px' },
      button: (kind) => ({
        padding: '7px 14px', fontFamily: 'inherit', fontSize: '13px', cursor: 'pointer',
        borderRadius: '7px', border: '1px solid transparent',
        color: kind === 'primary' ? 'var(--dsw-alias-label-on-accent)' : 'var(--dsw-alias-label-primary)',
        background: kind === 'primary' ? 'var(--dsw-alias-button-primary-fill)' : 'var(--dsw-alias-button-floating-fill)',
      }),
      ghost: {
        padding: '4px 9px', fontFamily: 'inherit', fontSize: '12px', cursor: 'pointer',
        borderRadius: '6px', border: '1px solid var(--dsw-alias-border-l2)',
        background: 'transparent', color: 'var(--dsw-alias-label-secondary)',
      },
      list: { display: 'flex', flexDirection: 'column', gap: '8px' },
      card: {
        display: 'flex', gap: '12px', alignItems: 'flex-start',
        padding: '12px 14px', borderRadius: '10px',
        background: 'var(--dsw-alias-bg-layer-1)',
        border: '1px solid var(--dsw-alias-border-l1)',
      },
      id: {
        flex: '0 0 auto', fontVariantNumeric: 'tabular-nums', fontSize: '12px',
        color: 'var(--dsw-alias-label-tertiary)', paddingTop: '2px', minWidth: '26px',
      },
      body: { flex: '1 1 auto', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '6px' },
      content: { color: 'var(--dsw-alias-label-primary)', fontSize: '13px', lineHeight: 1.5, wordBreak: 'break-word' },
      meta: { display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' },
      tag: {
        display: 'inline-block', padding: '1px 8px', borderRadius: '999px', fontSize: '11px',
        background: 'var(--dsw-alias-accent-soft)', color: 'var(--dsw-alias-accent-ink)',
      },
      time: { fontSize: '11px', color: 'var(--dsw-alias-label-tertiary)' },
      empty: {
        padding: '32px 16px', textAlign: 'center', fontSize: '13px',
        color: 'var(--dsw-alias-label-tertiary)',
        border: '1px dashed var(--dsw-alias-border-l2)', borderRadius: '10px',
      },
      mono: {
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '12px', color: 'var(--dsw-alias-label-secondary)',
      },
      okText: { fontSize: '12px', color: 'var(--dsw-alias-state-success-primary)' },
      errText: { fontSize: '12px', color: 'var(--dsw-alias-state-error-primary)' },
      overlay: {
        position: 'fixed', inset: 0, background: 'var(--dsw-alias-bg-mask-1, rgba(0,0,0,.45))',
        display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '32px', zIndex: 50,
      },
      dialog: {
        width: 'min(820px, 100%)', maxHeight: '80vh', display: 'flex', flexDirection: 'column', gap: '12px',
        padding: '18px', borderRadius: '12px',
        background: 'var(--dsw-alias-bg-base)', border: '1px solid var(--dsw-alias-border-l2)',
      },
      pre: {
        margin: 0, padding: '12px', borderRadius: '8px', overflow: 'auto', maxHeight: '52vh',
        background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid var(--dsw-alias-border-l1)',
        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
        fontSize: '12px', lineHeight: 1.5, color: 'var(--dsw-alias-label-primary)', whiteSpace: 'pre',
      },
    }

    async function getJson(path) {
      const res = await fetch(path)
      const data = await res.json()
      if (!res.ok) throw new Error((data && data.error) || `HTTP ${res.status}`)
      return data
    }
    async function sendJson(path, method, body) {
      const res = await fetch(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body || {}),
      })
      const data = await res.json()
      if (!res.ok) throw new Error((data && data.error) || `HTTP ${res.status}`)
      return data
    }

    function StatusRow({ runtime, total, t }) {
      const on = !!(runtime && runtime.running)
      return h('div', { style: T.statusRow },
        h('span', { style: T.dot(on) }),
        h('span', { style: T.statusText }, on ? t('running') : t('stopped')),
        runtime && runtime.error && runtime.error !== 'disabled'
          ? h('span', { style: T.errText }, runtime.error)
          : null,
        h('span', { style: T.statusMeta },
          total !== null ? h('span', null, t('total', { n: String(total) })) : null,
          h('span', { style: T.mono }, `${runtime?.sqlPort ?? ''}/${runtime?.mcpPort ?? ''}`)))
    }

    function MemoriesView({ t, onChanged }) {
      const [rows, setRows] = useState([])
      const [total, setTotal] = useState(null)
      const [q, setQ] = useState('')
      const [tag, setTag] = useState('')
      const [draft, setDraft] = useState('')
      const [draftTags, setDraftTags] = useState('')
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')
      const [notice, setNotice] = useState('')

      const load = useCallback(async () => {
        setError('')
        try {
          const params = new URLSearchParams()
          if (q.trim() !== '') params.set('q', q.trim())
          if (tag.trim() !== '') params.set('tag', tag.trim())
          const data = await getJson('/memel/memories?' + params.toString())
          setRows(data.rows || [])
          setTotal(data.total ?? 0)
        } catch (e) {
          setError(String((e && e.message) || e))
        }
      }, [q, tag])

      useEffect(() => { void load() }, [load])

      const add = async () => {
        const content = draft.trim()
        if (content === '') return
        setBusy(true); setError(''); setNotice('')
        try {
          await sendJson('/memel/memories', 'POST', { content, tags: draftTags.trim() })
          setDraft(''); setDraftTags(''); setNotice(t('added'))
          await load(); onChanged()
        } catch (e) {
          setError(String((e && e.message) || e))
        } finally { setBusy(false) }
      }

      const remove = async (id) => {
        if (!window.confirm(t('confirmRemove'))) return
        setBusy(true); setError('')
        try {
          await sendJson('/memel/memories', 'DELETE', { id })
          await load(); onChanged()
        } catch (e) {
          setError(String((e && e.message) || e))
        } finally { setBusy(false) }
      }

      return h('div', { style: T.panel },
        h('div', { style: T.toolbar },
          h('input', {
            style: { ...T.input, ...T.grow }, value: q, placeholder: t('search'),
            onChange: (e) => setQ(e.currentTarget.value),
          }),
          h('input', {
            style: { ...T.input, flex: '0 1 160px' }, value: tag, placeholder: t('filterTag'),
            onChange: (e) => setTag(e.currentTarget.value),
          })),
        h('div', { style: T.toolbar },
          h('input', {
            style: { ...T.input, ...T.grow }, value: draft, placeholder: t('addPlaceholder'),
            disabled: busy,
            onChange: (e) => setDraft(e.currentTarget.value),
            onKeyDown: (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void add() } },
          }),
          h('input', {
            style: { ...T.input, flex: '0 1 150px' }, value: draftTags, placeholder: t('tags'),
            disabled: busy, onChange: (e) => setDraftTags(e.currentTarget.value),
          }),
          h('button', { style: T.button('primary'), disabled: busy || draft.trim() === '', onClick: () => void add() }, t('add'))),
        error !== '' ? h('div', { style: T.errText }, error) : null,
        notice !== '' ? h('div', { style: T.okText }, notice) : null,
        rows.length === 0
          ? h('div', { style: T.empty }, q === '' && tag === '' ? t('empty') : t('noMatch'))
          : h('div', { style: T.list }, rows.map((row) => h('div', { key: row.id, style: T.card },
            h('div', { style: T.id }, '#' + String(row.id)),
            h('div', { style: T.body },
              h('div', { style: T.content }, String(row.content)),
              h('div', { style: T.meta },
                ...(String(row.tags || '').split(',').map((x) => x.trim()).filter(Boolean)
                  .map((one) => h('span', { key: one, style: T.tag }, one))),
                h('span', { style: T.time }, String(row.created_at || '')))),
            h('button', { style: T.ghost, disabled: busy, onClick: () => void remove(row.id) }, t('remove'))))),
      )
    }

    function BranchesView({ t, onChanged }) {
      const [rows, setRows] = useState([])
      const [current, setCurrent] = useState('')
      const [name, setName] = useState('')
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')

      const load = useCallback(async () => {
        setError('')
        try {
          const data = await getJson('/memel/branches')
          setRows(data.rows || [])
          setCurrent(data.current || '')
        } catch (e) { setError(String((e && e.message) || e)) }
      }, [])
      useEffect(() => { void load() }, [load])

      const create = async () => {
        const value = name.trim()
        if (value === '') return
        setBusy(true); setError('')
        try {
          await sendJson('/memel/branches', 'POST', { name: value })
          setName(''); await load(); onChanged()
        } catch (e) { setError(String((e && e.message) || e)) } finally { setBusy(false) }
      }
      const checkout = async (branch) => {
        setBusy(true); setError('')
        try {
          await sendJson('/memel/checkout', 'POST', { name: branch })
          await load(); onChanged()
        } catch (e) { setError(String((e && e.message) || e)) } finally { setBusy(false) }
      }

      return h('div', { style: T.panel },
        h('div', { style: T.toolbar },
          h('input', {
            style: { ...T.input, ...T.grow }, value: name, placeholder: t('newBranchPlaceholder'),
            disabled: busy, onChange: (e) => setName(e.currentTarget.value),
            onKeyDown: (e) => { if (e.key === 'Enter') { e.preventDefault(); void create() } },
          }),
          h('button', { style: T.button('primary'), disabled: busy || name.trim() === '', onClick: () => void create() }, t('create'))),
        error !== '' ? h('div', { style: T.errText }, error) : null,
        rows.length === 0
          ? h('div', { style: T.empty }, t('empty'))
          : h('div', { style: T.list }, rows.map((row) => {
            const isCurrent = row.name === current
            return h('div', { key: row.name, style: T.card },
              h('div', { style: T.body },
                h('div', { style: T.meta },
                  h('span', { style: { ...T.content, fontWeight: 600 } }, String(row.name)),
                  isCurrent ? h('span', { style: T.tag }, t('current')) : null,
                  row.dirty === 1 || row.dirty === true ? h('span', { style: T.time }, 'dirty') : null),
                h('div', { style: T.time }, String(row.latest_commit_message || '')),
                h('div', { style: T.mono }, String(row.hash || '').slice(0, 10))),
              isCurrent ? null : h('button', { style: T.ghost, disabled: busy, onClick: () => void checkout(row.name) }, t('switchTo')))
          })),
      )
    }

    function HistoryView({ t }) {
      const [rows, setRows] = useState([])
      const [diff, setDiff] = useState(null)
      const [busy, setBusy] = useState(false)
      const [error, setError] = useState('')

      const load = useCallback(async () => {
        setError('')
        try {
          const data = await getJson('/memel/commits')
          setRows(data.rows || [])
        } catch (e) { setError(String((e && e.message) || e)) }
      }, [])
      useEffect(() => { void load() }, [load])

      const showDiff = async () => {
        setBusy(true); setError('')
        try {
          const data = await getJson('/memel/diff')
          setDiff(data.text || '')
        } catch (e) { setError(String((e && e.message) || e)) } finally { setBusy(false) }
      }

      return h('div', { style: T.panel },
        h('div', { style: T.toolbar },
          h('button', { style: T.button('secondary'), disabled: busy, onClick: () => void showDiff() }, t('diff'))),
        error !== '' ? h('div', { style: T.errText }, error) : null,
        rows.length === 0
          ? h('div', { style: T.empty }, t('noCommits'))
          : h('div', { style: T.list }, rows.map((row) => h('div', { key: row.commit_hash, style: T.card },
            h('div', { style: T.id }, h('span', { style: T.mono }, String(row.commit_hash || '').slice(0, 7))),
            h('div', { style: T.body },
              h('div', { style: T.content }, String(row.message || '')),
              h('div', { style: T.meta },
                h('span', { style: T.time }, String(row.committer || '')),
                h('span', { style: T.time }, String(row.date || ''))))))),
        diff === null ? null : h('div', { style: T.overlay, onClick: () => setDiff(null) },
          h('div', { style: T.dialog, onClick: (e) => e.stopPropagation() },
            h('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between' } },
              h('div', { style: { fontWeight: 600, color: 'var(--dsw-alias-label-primary)' } }, t('diffTitle')),
              h('button', { style: T.ghost, onClick: () => setDiff(null) }, t('close'))),
            h('pre', { style: T.pre }, diff === '' ? '(no changes)' : diff))),
      )
    }

    function SettingsView({ t }) {
      const [draft, setDraft] = useState(null)
      const [busy, setBusy] = useState(false)
      const [notice, setNotice] = useState(null)

      useEffect(() => {
        let alive = true
        getJson('/memel/config')
          .then((data) => { if (alive && data && data.value) setDraft(data.value) })
          .catch(() => { if (alive) setDraft({ enabled: false, sqlPort: 3306, mcpPort: 7007, dataDir: '' }) })
        return () => { alive = false }
      }, [])

      if (draft === null) return h('div', { style: T.empty }, '…')

      const rowStyle = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }
      const labelStyle = { color: 'var(--dsw-alias-label-secondary)', fontSize: '13px' }
      const onSave = async () => {
        setBusy(true); setNotice(null)
        try {
          await sendJson('/memel/config/save', 'POST', {
            enabled: !!draft.enabled,
            sqlPort: Number(draft.sqlPort),
            mcpPort: Number(draft.mcpPort),
            dataDir: String(draft.dataDir),
          })
          setNotice({ kind: 'ok', text: t('saved') })
        } catch (e) {
          setNotice({ kind: 'bad', text: t('saveFailed', { error: String((e && e.message) || e) }) })
        } finally { setBusy(false) }
      }

      return h('div', { style: T.panel },
        h('div', { style: T.card, flexDirection: 'column', gap: '14px' },
          h('div', { style: rowStyle },
            h('span', { style: labelStyle }, t('enabled')),
            h('input', {
              type: 'checkbox', checked: !!draft.enabled, disabled: busy,
              style: { width: '16px', height: '16px', accentColor: 'var(--dsw-alias-accent)' },
              onChange: (e) => setDraft({ ...draft, enabled: e.currentTarget.checked }),
            })),
          h('div', { style: rowStyle },
            h('span', { style: labelStyle }, t('sqlPort')),
            h('input', { style: T.input, type: 'number', value: draft.sqlPort, disabled: busy,
              onChange: (e) => setDraft({ ...draft, sqlPort: e.currentTarget.value }) })),
          h('div', { style: rowStyle },
            h('span', { style: labelStyle }, t('mcpPort')),
            h('input', { style: T.input, type: 'number', value: draft.mcpPort, disabled: busy,
              onChange: (e) => setDraft({ ...draft, mcpPort: e.currentTarget.value }) })),
          h('div', { style: rowStyle },
            h('span', { style: labelStyle }, t('dataDir')),
            h('input', { style: { ...T.input, width: 'min(340px, 60%)' }, type: 'text', value: draft.dataDir, disabled: busy,
              onChange: (e) => setDraft({ ...draft, dataDir: e.currentTarget.value }) })),
          h('div', { style: { ...rowStyle, justifyContent: 'flex-start' } },
            h('button', { style: T.button('primary'), disabled: busy, onClick: () => void onSave() }, t('save')),
            notice ? h('span', { style: notice.kind === 'ok' ? T.okText : T.errText }, notice.text) : null),
          h('div', { style: { ...T.time, fontSize: '12px' } }, t('hint'))),
      )
    }

    function Section() {
      const t = translator()
      const [tab, setTab] = useState('memories')
      const [runtime, setRuntime] = useState(null)
      const [total, setTotal] = useState(null)
      const [version, setVersion] = useState(0)

      const reload = useCallback(async () => {
        try {
          const data = await getJson('/memel/config')
          setRuntime({ ...(data.runtime || {}), ...(data.value || {}) })
        } catch { /* the tab view reports its own failure */ }
        try {
          const list = await getJson('/memel/memories')
          setTotal(list.total ?? 0)
        } catch { /* ignore */ }
      }, [])

      useEffect(() => { void reload() }, [reload, version])

      const onChanged = useCallback(() => setVersion((v) => v + 1), [])
      const tabs = [
        { id: 'memories', label: t('configTab'), view: MemoriesView },
        { id: 'branches', label: t('branchesTab'), view: BranchesView },
        { id: 'history', label: t('historyTab'), view: HistoryView },
        { id: 'settings', label: t('settingsTab'), view: SettingsView },
      ]
      const active = tabs.find((x) => x.id === tab) || tabs[0]

      return h('div', { style: T.panel },
        h(StatusRow, { runtime, total, t }),
        h('div', { style: T.tabs }, tabs.map((item) => h('button', {
          key: item.id, style: T.tab(item.id === active.id), onClick: () => setTab(item.id),
        }, item.label))),
        h(active.view, { key: active.id + ':' + String(version), t, onChanged }),
      )
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'memel',
          order: 60,
          label: () => translator()('configTab') === '记忆' ? 'memeL 记忆库' : 'memeL memory',
          locale: NS,
        }, Section))
      },
    }
  },
})
