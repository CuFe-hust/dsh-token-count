// =============================================================================
// DSH dynamic plugin — "DeepSeek Token Cost Today" (CLIENT half)
//
// Paste everything below this header into the `code.client` argument of
// `cordis_define`. Renders a floating pill + panel in the `shell.overlay` slot.
// =============================================================================

return {
  inject: ['timer'],
  apply(ctx) {
    var slots = ctx.get('slots')
    if (slots === undefined) return
    var el = React.createElement

    styles.insert(`
      .tcc-widget{position:fixed;right:16px;bottom:16px;z-index:99999;display:flex;flex-direction:column;align-items:flex-end;gap:8px;font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;}
      .tcc-pill{pointer-events:auto;display:inline-flex;align-items:center;gap:8px;padding:7px 12px;border:1px solid rgba(255,255,255,.14);border-radius:999px;background:rgba(18,20,26,.94);color:#e8eaf0;box-shadow:0 4px 16px rgba(0,0,0,.28);cursor:pointer;font-size:12px;line-height:1;}
      .tcc-pill:hover{background:rgba(28,31,40,.96);}
      .tcc-pill-label{color:#9aa1b0;font-weight:500;}
      .tcc-pill-tokens{font-variant-numeric:tabular-nums;color:#cbd2e0;}
      .tcc-pill-cost{font-variant-numeric:tabular-nums;font-weight:700;color:#7dd3a8;}
      .tcc-pill-chev{color:#6b7280;}
      .tcc-panel{pointer-events:auto;width:380px;max-width:calc(100vw - 32px);max-height:calc(100vh - 80px);overflow-y:auto;border:1px solid rgba(255,255,255,.12);border-radius:12px;background:rgba(18,20,26,.97);color:#e8eaf0;box-shadow:0 8px 32px rgba(0,0,0,.38);font-size:12px;text-align:left;}
      .tcc-panel-head{display:flex;align-items:center;gap:8px;padding:10px 12px;border-bottom:1px solid rgba(255,255,255,.08);position:sticky;top:0;background:rgba(18,20,26,.97);}
      .tcc-panel-title{font-weight:700;font-size:13px;}
      .tcc-panel-day{color:#9aa1b0;font-size:11px;}
      .tcc-close{margin-left:auto;}
      .tcc-btn{pointer-events:auto;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#dfe3ec;border-radius:7px;padding:3px 8px;cursor:pointer;font-size:11px;line-height:1.4;}
      .tcc-btn:hover{background:rgba(255,255,255,.12);}
      .tcc-btn:disabled{opacity:.5;cursor:default;}
      .tcc-error{padding:8px 12px;color:#f0a7a3;font-size:11px;border-bottom:1px solid rgba(255,255,255,.06);}
      .tcc-section-title{padding:8px 12px 2px;color:#9aa1b0;font-size:11px;font-weight:600;}
      .tcc-totals{display:flex;flex-wrap:wrap;gap:6px 14px;padding:10px 12px;border-bottom:1px solid rgba(255,255,255,.08);color:#9aa1b0;}
      .tcc-totals b{color:#e8eaf0;font-variant-numeric:tabular-nums;}
      .tcc-rows{max-height:300px;overflow-y:auto;}
      .tcc-row{border-bottom:1px solid rgba(255,255,255,.06);padding:8px 12px;}
      .tcc-row-name{display:flex;align-items:center;gap:6px;flex-wrap:wrap;}
      .tcc-model{font-weight:600;color:#e8eaf0;}
      .tcc-row-stats{display:flex;gap:14px;color:#9aa1b0;font-variant-numeric:tabular-nums;margin-top:4px;align-items:center;}
      .tcc-row-stats b{color:#dfe3ec;}
      .tcc-row-cost{font-weight:700;color:#7dd3a8;margin-left:auto;}
      .tcc-empty{padding:16px 12px;color:#6b7280;text-align:center;}
    `)

    function fmtTokens(n) {
      n = Math.round(Number(n) || 0)
      var s = String(n)
      var out = ''
      for (var i = s.length - 1; i >= 0; i--) {
        out = s.charAt(i) + out
        if (i > 0 && (s.length - i) % 3 === 0) out = ',' + out
      }
      return out
    }
    function fmtMoney(n, currency) {
      var sym = currency === 'CNY' ? '¥' : '$'
      if (n == null) return sym + '—'
      var v = Number(n) || 0
      if (v === 0) return sym + '0.00'
      if (v < 0.01) return sym + v.toFixed(4)
      return sym + v.toFixed(2)
    }

    function Panel(props) {
      var platform = props.platform
      var syncing = props.syncing
      var syncError = props.syncError

      return el('div', { className: 'tcc-panel' },
        el('div', { className: 'tcc-panel-head' },
          el('span', { className: 'tcc-panel-title' }, '今日 Token 消耗'),
          el('span', { className: 'tcc-panel-day' }, platform ? platform.day : ''),
          el('button', { className: 'tcc-btn tcc-close', onClick: props.onClose }, '×'),
          el('button', { className: 'tcc-btn', disabled: syncing, onClick: props.onSync }, syncing ? '同步中…' : '同步平台')
        ),
        syncError ? el('div', { className: 'tcc-error' }, syncError) : null,
        platform
          ? el('div', null,
              el('div', { className: 'tcc-section-title' }, '平台数据 · ' + platform.day + '（真实账单）'),
              el('div', { className: 'tcc-totals' },
                el('span', null, '请求 ', el('b', null, fmtTokens(platform.totals.requests))),
                el('span', null, 'Tokens ', el('b', null, fmtTokens(platform.totals.tokens))),
                el('span', null, '费用 ', el('b', null, fmtMoney(platform.totals.cost, platform.currency)))
              ),
              platform.rows.length === 0
                ? el('div', { className: 'tcc-empty' }, '当天暂无用量')
                : el('div', { className: 'tcc-rows' },
                    platform.rows.map(function (r) {
                      return el('div', { className: 'tcc-row', key: 'p::' + r.model },
                        el('div', { className: 'tcc-row-name' }, el('span', { className: 'tcc-model' }, r.model)),
                        el('div', { className: 'tcc-row-stats' },
                          el('span', null, '入 ', el('b', null, fmtTokens(r.cacheHit + r.cacheMiss))),
                          el('span', null, '出 ', el('b', null, fmtTokens(r.response))),
                          el('span', null, '总 ', el('b', null, fmtTokens(r.tokens))),
                          el('span', { className: 'tcc-row-cost' }, fmtMoney(r.cost, platform.currency))
                        )
                      )
                    })
                  )
            )
          : el('div', { className: 'tcc-empty' }, syncing ? '同步中…' : '点击「同步平台」拉取数据')
      )
    }

    function Widget() {
      var platformState = React.useState(null)
      var platform = platformState[0]
      var setPlatform = platformState[1]
      var openState = React.useState(false)
      var open = openState[0]
      var setOpen = openState[1]
      var syncingState = React.useState(false)
      var syncing = syncingState[0]
      var setSyncing = syncingState[1]
      var errState = React.useState(null)
      var syncError = errState[0]
      var setSyncError = errState[1]

      function runSync() {
        setSyncing(true)
        setSyncError(null)
        host.call('sync').then(function (res) {
          setSyncing(false)
          if (res && res.ok) { setPlatform(res); setSyncError(null) }
          else { setSyncError((res && res.error) || '同步失败') }
        }).catch(function (e) {
          setSyncing(false)
          setSyncError('同步异常: ' + (e && e.message ? e.message : e))
        })
      }

      React.useEffect(function () {
        runSync()
        var dispose = ctx.interval(runSync, 300000)
        return dispose
      }, [])

      var pillTokens = platform ? fmtTokens(platform.totals.tokens) : '—'
      var pillCost = platform ? fmtMoney(platform.totals.cost, platform.currency) : '—'

      return el('div', { className: 'tcc-widget' },
        open ? el(Panel, { platform: platform, syncing: syncing, syncError: syncError, onSync: runSync, onClose: function () { setOpen(false) } }) : null,
        el('button', { className: 'tcc-pill', onClick: function () { setOpen(!open) } },
          el('span', { className: 'tcc-pill-label' }, '今日'),
          el('span', { className: 'tcc-pill-tokens' }, pillTokens + ' tok'),
          el('span', { className: 'tcc-pill-cost' }, pillCost),
          el('span', { className: 'tcc-pill-chev' }, open ? '▾' : '▴')
        )
      )
    }

    slots.inject('shell.overlay', function () {
      return slots.register(
        { name: 'shell.overlay', id: 'token-cost-today', order: 500 },
        function () { return el(Widget) }
      )
    })
  }
}
