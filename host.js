// =============================================================================
// DSH dynamic plugin — "DeepSeek Token Cost Today" (HOST half)
//
// Shows today's per-model token usage and cost, pulled from the DeepSeek
// platform dashboard's private usage endpoints (platform.deepseek.com/usage).
//
// This file is the FUNCTION BODY for the `code.host` argument of DSH's
// `cordis_define` tool: paste everything below this header into code.host.
//
// It reads `deepseek-platform.json` from the session workspace root:
//   { "userToken": "<your platform.deepseek.com userToken>" }
// Copy `deepseek-platform.example.json` to `deepseek-platform.json` first.
// =============================================================================

return {
  apply(ctx) {
    function num(v) { var n = Number(v); return Number.isFinite(n) ? n : 0 }
    function pad2(n) { return (n < 10 ? '0' : '') + n }
    function shq(s) { return "'" + String(s) + "'" }

    // ---- token config ----
    function configPath() {
      var sp = ctx.get('sandboxPolicy')
      if (sp && sp.workspaceRoot) return sp.workspaceRoot + '/deepseek-platform.json'
      return 'deepseek-platform.json'
    }

    async function readToken() {
      // primary: shell `cat` (the shell service is also what curl uses below)
      var shell = ctx.get('shell')
      if (shell) {
        try {
          var spec = shell.resolve({ command: 'cat ' + shq(configPath()), timeoutMs: 5000, stdoutMaxBytes: 20000 })
          var res = await shell.run(spec)
          if (res.exitCode === 0) {
            var cfg = JSON.parse((res.stdout && res.stdout.text) || '')
            var tok = cfg && cfg.userToken != null ? String(cfg.userToken).trim() : ''
            if (tok) return tok
          }
        } catch (e) { /* fall through to fs */ }
      }
      // fallback: fs service
      var fs = ctx.get('fs')
      if (fs) {
        try {
          var target = await fs.resolve(configPath())
          var text = await fs.readText(target)
          var cfg2 = JSON.parse(text)
          var tok2 = cfg2 && cfg2.userToken != null ? String(cfg2.userToken).trim() : ''
          if (tok2) return tok2
        } catch (e) { /* ignore */ }
      }
      return null
    }

    // ---- HTTP via shell curl (the web service cannot send Authorization) ----
    function curlJson(url, token) {
      var shell = ctx.get('shell')
      if (!shell) return Promise.reject(new Error('shell service unavailable'))
      var cmd = 'curl -sS --max-time 20 ' +
        '-H ' + shq('Authorization: Bearer ' + token) + ' ' +
        '-H ' + shq('Accept: application/json') + ' ' +
        '-A ' + shq('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36') + ' ' +
        '-H ' + shq('Referer: https://platform.deepseek.com/usage') + ' ' +
        shq(url)
      var spec = shell.resolve({ command: cmd, timeoutMs: 25000, stdoutMaxBytes: 600000 })
      return shell.run(spec).then(function (res) {
        if (res.exitCode !== 0) {
          var e = (res.stderr && res.stderr.text) || ''
          throw new Error('curl exit ' + res.exitCode + (e ? ' ' + e : ''))
        }
        var out = (res.stdout && res.stdout.text) || ''
        try { return JSON.parse(out) }
        catch (err) { throw new Error('non-JSON response: ' + String(out).slice(0, 160)) }
      })
    }

    // Today is bucketed by China time (UTC+8), matching the platform UI.
    function chinaDate() {
      var d = new Date(Date.now() + 8 * 3600 * 1000)
      return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }
    }
    function todayDay() {
      var c = chinaDate()
      return c.year + '-' + pad2(c.month) + '-' + pad2(c.day)
    }

    function pickDay(days, today) {
      if (!Array.isArray(days) || days.length === 0) return null
      var best = null
      for (var i = 0; i < days.length; i++) {
        var d = days[i]
        if (!d || typeof d.date !== 'string') continue
        if (d.date === today) return d
        if (d.date <= today && (!best || d.date > best.date)) best = d
      }
      return best
    }

    function categorize(items) {
      var r = { cacheHit: 0, cacheMiss: 0, response: 0, requests: 0 }
      if (!Array.isArray(items)) return r
      for (var i = 0; i < items.length; i++) {
        var it = items[i]
        if (!it) continue
        var t = String(it.type || '').toUpperCase()
        var a = num(it.amount)
        if (t === 'PROMPT_CACHE_HIT_TOKEN') r.cacheHit += a
        else if (t === 'PROMPT_CACHE_MISS_TOKEN') r.cacheMiss += a
        else if (t === 'RESPONSE_TOKEN') r.response += a
        else if (t === 'REQUEST') r.requests += a
      }
      return r
    }

    function parsePlatform(amount, cost, today) {
      var amountDays = amount && amount.data && amount.data.biz_data && amount.data.biz_data.days
      var costBiz = cost && cost.data && cost.data.biz_data
      var costEntry = Array.isArray(costBiz) ? (costBiz[0] || null) : costBiz
      var costDays = costEntry && costEntry.days
      var currency = (costEntry && costEntry.currency) || 'CNY'

      var amountDay = pickDay(amountDays, today)
      var costDay = pickDay(costDays, today)
      if (!amountDay && !costDay) return null

      var day = (amountDay && amountDay.date) || (costDay && costDay.date) || today
      var models = {}
      function ensure(model) {
        if (!models[model]) models[model] = { model: model, cacheHit: 0, cacheMiss: 0, response: 0, requests: 0, cost: 0 }
        return models[model]
      }

      var ad = amountDay && amountDay.data
      if (Array.isArray(ad)) {
        for (var i = 0; i < ad.length; i++) {
          var mu = ad[i]
          var m = ensure(mu && mu.model ? String(mu.model) : 'unknown')
          var u = categorize(mu && mu.usage)
          m.cacheHit += u.cacheHit; m.cacheMiss += u.cacheMiss; m.response += u.response; m.requests += u.requests
        }
      }

      var cd = costDay && costDay.data
      if (Array.isArray(cd)) {
        for (var j = 0; j < cd.length; j++) {
          var cu = cd[j]
          var cm = ensure(cu && cu.model ? String(cu.model) : 'unknown')
          var cuu = categorize(cu && cu.usage)
          cm.cost += cuu.cacheHit + cuu.cacheMiss + cuu.response
        }
      }

      var rows = []
      var totals = { tokens: 0, cost: 0, requests: 0 }
      for (var key in models) {
        if (!Object.prototype.hasOwnProperty.call(models, key)) continue
        var mm = models[key]
        mm.tokens = mm.cacheHit + mm.cacheMiss + mm.response
        rows.push(mm)
        totals.tokens += mm.tokens
        totals.cost += mm.cost
        totals.requests += mm.requests
      }
      rows.sort(function (a, b) { return b.tokens - a.tokens })
      return { day: day, currency: currency, rows: rows, totals: totals }
    }

    async function sync() {
      var token = await readToken()
      if (!token) return { ok: false, error: '未配置 userToken：请在 workspace 根目录的 deepseek-platform.json 里填写（参考 deepseek-platform.example.json）' }
      var c = chinaDate()
      var today = todayDay()
      var base = 'https://platform.deepseek.com/api/v0/usage/'
      var amount, cost
      try { amount = await curlJson(base + 'amount?month=' + c.month + '&year=' + c.year, token) }
      catch (e) { return { ok: false, error: 'amount 请求失败: ' + e.message } }
      try { cost = await curlJson(base + 'cost?month=' + c.month + '&year=' + c.year, token) }
      catch (e) { return { ok: false, error: 'cost 请求失败: ' + e.message } }
      if (amount && (amount.code === 40002 || amount.code === 40003)) return { ok: false, error: 'userToken 无效或已过期' }
      if (cost && (cost.code === 40002 || cost.code === 40003)) return { ok: false, error: 'userToken 无效或已过期' }
      var parsed = parsePlatform(amount, cost, today)
      if (!parsed) return { ok: false, error: '未能解析出用量数据' }
      return { ok: true, day: parsed.day, currency: parsed.currency, rows: parsed.rows, totals: parsed.totals }
    }

    harness.handle('sync', function () { return sync() })
  }
}
