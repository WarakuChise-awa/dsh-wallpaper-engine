/**
 * Client half of dsh-wallpaper-engine.
 *
 * Registers a settings page and a body-level backdrop. The backdrop is the only
 * DOM outside #root; it is a non-interactive fixed layer below the app frame.
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-wallpaper-engine',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement

    const NS = 'wallpaper'
    const STORAGE_KEY = 'dsh-wallpaper-engine:v1'
    const SCAN_TTL_MS = 20_000
    const SCENE_PING_MS = 1500
    const SCENE_LOAD_TIMEOUT_MS = 30_000
    const FPS_CHOICES = [60, 30, 15]

    const EN = {
      nav: 'Dynamic wallpaper',
      title: 'Dynamic wallpaper',
      intro: 'Use local Wallpaper Engine projects as the DSH background without changing the Windows desktop wallpaper.',
      enable: 'Enable dynamic wallpaper',
      statusEngine: 'Wallpaper Engine detected · {count} available',
      statusMissing: 'Wallpaper Engine not detected (install it and download local wallpapers in Steam)',
      statusEmpty: 'Wallpaper Engine is installed, but no local projects were found',
      statusFailed: 'Wallpaper scan failed. Check the DSH log and try again.',
      scanning: 'Scanning…',
      rescan: 'Rescan',
      sceneLive: 'Scene playback',
      sceneLiveHint: 'Plays the scene as a silent looping background without scene interaction. When off, the scene and its renderer are removed and the preview image is shown.',
      fps: 'Frame rate',
      filterAll: 'All',
      filterVideo: 'Video wallpapers',
      filterScene: 'Scene wallpapers',
      filterStatic: 'Static preview',
      kind_video: 'Video',
      kind_scene: 'Scene',
      kind_image: 'Static',
      use: 'Use',
      useNamed: 'Use wallpaper: {title}',
      inUse: 'In use',
      emptyFiltered: 'No wallpapers in this category.',
      loadFailed: 'Wallpaper failed to load; the local background was restored.',
      missingProject: 'The selected wallpaper is no longer available. Choose another below.',
      previewUnavailable: 'No preview',
      noScenes: 'No scene wallpapers are available.',
      retry: 'Retry',
      appearanceTitle: 'Background appearance',
      panelOpacity: 'Interface opacity',
      panelOpacityHint: '0% lets the wallpaper show through completely; higher values add more interface fill.',
      backgroundBlur: 'Background blur',
      backgroundBlurHint: 'Softens wallpaper detail so foreground text stays readable.',
      monetHint: 'The composer, New Session button, and any available environment or file cards are tinted from the current wallpaper preview; text contrast is checked against the active theme.',
      controlsTitle: 'Wallpaper console',
      controlsHint: 'Settings are saved for this wallpaper and reloaded into the scene when changed.',
      controlsEmpty: 'This scene does not declare customizable properties.',
      controlsUnsupported: 'This property type is controlled by the wallpaper and is not editable here.',
      controlsReset: 'Reset this wallpaper',
      controlsResetDone: 'Defaults restored',
      controlsLoading: 'Loading scene controls…',
      controlsLoadFailed: 'Could not load scene controls.',
      controlsChanged: '{count} changed',
      controlsDefault: 'Default',
      controlsGroup_camera: 'Camera / view',
      controlsGroup_audio: 'Audio response',
      controlsGroup_text: 'Text',
      controlsGroup_mouse: 'Mouse',
      controlsGroup_music: 'Music',
      controlsGroup_general: 'General',
      controlsApplyError: 'Could not save scene controls.',
      controlsNoLive: 'Scene playback is off; changes will apply the next time it plays.',
      controlsReloading: 'Reloading scene…',
      controlsGroupMore: 'Other',
      footnote: 'Everything runs locally. Wallpaper Engine projects are read-only; the Windows desktop wallpaper is never changed.',
    }

    const ZH = {
      nav: '动态壁纸',
      title: '动态壁纸',
      intro: '把 Wallpaper Engine 的本地壁纸铺在 DSH 客户端背景上，不修改系统桌面壁纸。',
      enable: '启用动态壁纸',
      statusEngine: '已检测到 Wallpaper Engine · 可用 {count} 张',
      statusMissing: '未检测到 Wallpaper Engine（需要先安装并在 Steam 中下载本地壁纸）',
      statusEmpty: 'Wallpaper Engine 已安装，但没有找到本地壁纸工程',
      statusFailed: '扫描壁纸失败，请查看 DSH 日志后重试',
      scanning: '扫描中…',
      rescan: '重新扫描',
      sceneLive: '场景播放',
      sceneLiveHint: '将场景作为静音循环背景播放，不响应鼠标、键盘或场景内的点击交互。关闭后会卸载场景并停止渲染，改用预览图。',
      fps: '帧率',
      filterAll: '全部',
      filterVideo: '视频壁纸',
      filterScene: '场景壁纸',
      filterStatic: '静态预览',
      kind_video: '视频壁纸',
      kind_scene: '场景壁纸',
      kind_image: '静态预览',
      use: '使用',
      useNamed: '使用壁纸：{title}',
      inUse: '使用中',
      emptyFiltered: '这个分类里没有壁纸。',
      loadFailed: '壁纸加载失败，已回退到本地背景。',
      missingProject: '当前选择的壁纸已不可用，请在下方重新选择。',
      previewUnavailable: '暂无预览',
      noScenes: '当前没有可用的场景壁纸。',
      retry: '重试',
      appearanceTitle: '背景外观',
      panelOpacity: '界面不透明度',
      panelOpacityHint: '0% 完全透出壁纸，数值越高界面底色越实。',
      backgroundBlur: '背景模糊',
      backgroundBlurHint: '柔化壁纸细节，让前景文字更清晰。',
      monetHint: '对话框、新会话按钮以及当前版本提供的环境与文件卡片会从当前壁纸预览自动提取莫奈式配色，并按主题文字颜色校验对比度。',
      controlsTitle: '壁纸自定义控制台',
      controlsHint: '只修改当前壁纸的配置，变更后重新加载该场景。',
      controlsEmpty: '这个场景没有声明可自定义的属性。',
      controlsUnsupported: '该属性由壁纸内部逻辑控制，不能在这里编辑。',
      controlsReset: '恢复此壁纸默认值',
      controlsResetDone: '已恢复默认值',
      controlsLoading: '正在读取场景控制项…',
      controlsLoadFailed: '读取场景控制项失败。',
      controlsChanged: '{count} 项已修改',
      controlsDefault: '默认值',
      controlsGroup_camera: '画面镜头',
      controlsGroup_audio: '音频感应',
      controlsGroup_text: '文字',
      controlsGroup_mouse: '鼠标',
      controlsGroup_music: '音乐',
      controlsGroup_general: '通用',
      controlsApplyError: '保存场景控制项失败。',
      controlsNoLive: '场景播放已关闭，修改会在下次播放时应用。',
      controlsReloading: '正在重新加载场景…',
      controlsGroupMore: '其他设置',
      footnote: '全部在本地运行，对 Wallpaper Engine 工程只读，不会修改 Windows 桌面壁纸。',
    }

    function clampFps(value) {
      const n = Math.round(Number(value) || 30)
      return Math.max(15, Math.min(60, n))
    }

    function clampPanelOpacity(value) {
      const n = Math.round(Number(value))
      return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 32
    }

    function clampBackgroundBlur(value) {
      const n = Math.round(Number(value))
      return Number.isFinite(n) ? Math.max(0, Math.min(32, n)) : 12
    }

    function defaultConfig() {
      return { enabled: false, projectId: '', fps: 30, sceneLive: false, panelOpacity: 32, backgroundBlur: 12 }
    }

    function normalizeConfig(raw) {
      const id = typeof raw.projectId === 'string' && /^[0-9a-f]{8,64}$/i.test(raw.projectId) ? raw.projectId : ''
      return {
        enabled: raw.enabled === true,
        projectId: id,
        fps: clampFps(raw.fps),
        sceneLive: raw.sceneLive === true,
        panelOpacity: clampPanelOpacity(raw.panelOpacity),
        backgroundBlur: clampBackgroundBlur(raw.backgroundBlur),
      }
    }

    function readStoredConfig() {
      try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
        return raw && typeof raw === 'object' ? normalizeConfig(raw) : defaultConfig()
      } catch {
        return defaultConfig()
      }
    }

    function createStore() {
      let config = readStoredConfig()
      let items = []
      let engine = null
      let scanError = null
      let scanned = false
      let scanning = false
      let loadError = ''
      let attempt = 0
      let lastFetchAt = 0
      let inflight = null
      let scanGeneration = 0
      let hydrating = null
      let configDirty = false
      let saveTimer = 0
      let controlsProjectId = ''
      let controlsProperties = []
      let controlsValues = {}
      let controlsLoading = false
      let controlsError = ''
      let controlsRevision = 0
      let controlsRequest = 0
      const listeners = new Set()
      let snapshot = build()

      function build() {
        const item = items.find((candidate) => candidate.id === config.projectId) || null
        const supported = Boolean(item) && (
          item.kind === 'video'
          || (item.kind === 'scene' && (config.sceneLive || Boolean(item.preview)))
          || (item.kind === 'image' && Boolean(item.preview))
        )
        const sceneFallback = Boolean(
          loadError && item && item.kind === 'scene' && item.preview,
        )
        return {
          enabled: config.enabled,
          projectId: config.projectId,
          fps: config.fps,
          sceneLive: config.sceneLive,
          panelOpacity: config.panelOpacity,
          backgroundBlur: config.backgroundBlur,
          items,
          engine,
          scanError,
          scanned,
          scanning,
          loadError,
          scannedAt: lastFetchAt,
          attempt,
          item,
          sceneFallback,
          controlsLoading,
          controlsError,
          controlsProjectId,
          controlsProperties,
          controlsValues,
          controlsRevision,
          // On a scene failure Aula keeps the wallpaper visible by switching
          // to the stored still/preview image. Do the same when we have a
          // preview; the error banner and Retry action stay available.
          visible: config.enabled && supported && (!loadError || sceneFallback),
        }
      }

      function publish() {
        snapshot = build()
        for (const listener of listeners) {
          try { listener() } catch (_) {}
        }
      }

      function persist() {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({
            enabled: config.enabled,
            projectId: config.projectId,
            fps: config.fps,
            sceneLive: config.sceneLive,
            panelOpacity: config.panelOpacity,
            backgroundBlur: config.backgroundBlur,
          }))
        } catch (_) {}
        configDirty = true
        if (saveTimer) window.clearTimeout(saveTimer)
        saveTimer = window.setTimeout(() => {
          saveTimer = 0
          const payload = {
            enabled: config.enabled,
            projectId: config.projectId,
            fps: config.fps,
            sceneLive: config.sceneLive,
            panelOpacity: config.panelOpacity,
            backgroundBlur: config.backgroundBlur,
          }
          fetch('/dsh-wallpaper/api/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify(payload),
          }).catch(() => {})
        }, 180)
      }

      function controlsPayload() {
        return {
          loading: controlsLoading,
          error: controlsError,
          projectId: controlsProjectId,
          properties: controlsProperties,
          values: controlsValues,
        }
      }

      async function loadControls(projectId) {
        if (!projectId) return null
        if (controlsProjectId === projectId && controlsProperties.length > 0 && !controlsError && !controlsLoading) return controlsPayload()
        const request = ++controlsRequest
        controlsProjectId = projectId
        controlsProperties = []
        controlsValues = {}
        controlsError = ''
        controlsLoading = true
        controlsRevision += 1
        publish()
          try {
            const response = await fetch('/dsh-wallpaper/api/scene-controls/' + encodeURIComponent(projectId), {
            cache: 'no-store',
            credentials: 'same-origin',
          })
            if (!response.ok) throw new Error('HTTP ' + response.status)
            const data = await response.json()
            if (request !== controlsRequest || config.projectId !== projectId) return null
          controlsProperties = Array.isArray(data.properties) ? data.properties : []
          controlsValues = data.stored && typeof data.stored === 'object' ? data.stored : {}
          controlsRevision += 1
          controlsLoading = false
          publish()
          return controlsPayload()
        } catch (error) {
          if (request !== controlsRequest || config.projectId !== projectId) return null
          controlsLoading = false
          controlsError = String((error && error.message) || error)
          publish()
          return controlsPayload()
        }
      }

      async function saveControls(projectId, values) {
        if (!projectId) return false
        const request = ++controlsRequest
        controlsProjectId = projectId
        controlsValues = { ...values }
        controlsRevision += 1
        controlsError = ''
        publish()
        try {
          const response = await fetch('/dsh-wallpaper/api/scene-controls/' + encodeURIComponent(projectId), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'same-origin',
            body: JSON.stringify({ values }),
          })
          if (!response.ok) throw new Error('HTTP ' + response.status)
          const data = await response.json()
          if (request !== controlsRequest || config.projectId !== projectId) return false
          controlsProperties = Array.isArray(data.properties) ? data.properties : controlsProperties
          controlsValues = data.stored && typeof data.stored === 'object' ? data.stored : values
          controlsRevision += 1
          controlsLoading = false
          controlsError = ''
          publish()
          return true
        } catch (error) {
          if (request !== controlsRequest || config.projectId !== projectId) return false
          controlsLoading = false
          controlsError = String((error && error.message) || error)
          publish()
          return false
        }
      }

      function commit() {
        persist()
        publish()
      }

      async function scan(force) {
        if (!force && inflight) return inflight
        if (!force && scanned && Date.now() - lastFetchAt < SCAN_TTL_MS) return snapshot
        const generation = ++scanGeneration
        scanning = true
        publish()
        const task = (async () => {
          let data = null
          let failure = null
          try {
            const response = await fetch('/dsh-wallpaper/api/scan' + (force ? '?force=1' : ''), {
              cache: 'no-store',
              credentials: 'same-origin',
            })
            if (!response.ok) throw new Error('HTTP ' + response.status)
            data = await response.json()
          } catch (error) {
            failure = { code: 'SCAN_FAILED', message: String((error && error.message) || error) }
          }
          if (generation !== scanGeneration) return data || failure
          if (data) {
            items = Array.isArray(data.items) ? data.items : []
            engine = data.engine || null
            scanError = data.error || null
            lastFetchAt = Date.now()
          } else {
            scanError = failure
          }
          scanned = true
          const selectedExists = items.some((candidate) => candidate.id === config.projectId)
          if (config.projectId && !selectedExists && config.enabled) {
            loadError = 'missing'
          } else if (loadError === 'missing' && selectedExists) {
            loadError = ''
          }
          return data || { items, engine, error: scanError, scannedAt: Date.now() }
        })()
        inflight = task
        try {
          return await task
        } finally {
          if (inflight === task) inflight = null
          if (generation === scanGeneration) {
            scanning = false
            publish()
          }
        }
      }

      async function hydrate() {
        if (hydrating) return hydrating
        hydrating = (async () => {
          try {
            const response = await fetch('/dsh-wallpaper/api/settings', { cache: 'no-store', credentials: 'same-origin' })
            if (!response.ok) return null
            const data = await response.json()
            if (!data || !data.config || typeof data.config !== 'object') return null
            const saved = normalizeConfig(data.config)
            if (configDirty) return saved
            const changed = JSON.stringify(saved) !== JSON.stringify(config)
            config = saved
            if (scanned) {
              const exists = items.some((candidate) => candidate.id === config.projectId)
              if (config.projectId && !exists && config.enabled) loadError = 'missing'
              else if (loadError === 'missing' && exists) loadError = ''
            }
            if (changed) publish()
            return saved
          } catch {
            return null
          }
        })()
        return hydrating
      }

      return {
        subscribe(listener) {
          listeners.add(listener)
          return () => listeners.delete(listener)
        },
        getSnapshot() { return snapshot },
        hydrate,
        scan,
        apply(projectId) {
          if (!projectId) return
          config = { ...config, projectId, enabled: true }
          loadError = ''
          attempt += 1
          commit()
        },
        setEnabled(enabled) {
          config = { ...config, enabled: enabled === true }
          if (enabled === true) {
            loadError = ''
            attempt += 1
          }
          commit()
        },
        setFps(value) {
          config = { ...config, fps: clampFps(value) }
          commit()
        },
        setSceneLive(value) {
          config = { ...config, sceneLive: value === true }
          loadError = ''
          attempt += 1
          commit()
        },
        setPanelOpacity(value) {
          config = { ...config, panelOpacity: clampPanelOpacity(value) }
          commit()
        },
        setBackgroundBlur(value) {
          config = { ...config, backgroundBlur: clampBackgroundBlur(value) }
          commit()
        },
        loadControls,
        saveControls,
        controlsPayload,
        retry() {
          loadError = ''
          attempt += 1
          publish()
        },
        reportLoadError(message) {
          if (!config.projectId || loadError) return
          loadError = String(message || 'load-failed')
          publish()
        },
      }
    }

    function useStore(store) {
      return React.useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot)
    }

    function useLocale(ctx) {
      React.useSyncExternalStore(
        (listener) => ctx.locale.subscribe(listener),
        () => ctx.locale.getSnapshot(),
        () => ctx.locale.getSnapshot(),
      )
      return ctx.locale.bind(NS)
    }

    function translate(t, key, params) {
      let text = t(key)
      if (params) {
        for (const [name, value] of Object.entries(params)) text = text.replaceAll('{' + name + '}', String(value))
      }
      return text
    }

    function colorToHex(value) {
      const parts = String(value || '').trim().split(/\s+/).map(Number)
      if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return '#ffffff'
      return '#' + parts.map((part) => {
        const n = Math.max(0, Math.min(255, Math.round(part * 255)))
        return n.toString(16).padStart(2, '0')
      }).join('')
    }

    function hexToColor(value) {
      const text = String(value || '').trim()
      if (!/^#[0-9a-f]{6}$/i.test(text)) return null
      return [1, 3, 5].map((index) => Math.round(parseInt(text.slice(index, index + 2), 16) / 255 * 1000) / 1000).join(' ')
    }

    function sameValue(left, right) {
      return JSON.stringify(left) === JSON.stringify(right)
    }

    function propertyCondition(definition, values) {
      const expression = definition && definition.condition
      if (!expression) return true
      // The condition is a small sandbox expression from the wallpaper
      // project. Only identifiers, literals and comparison/logical operators
      // are turned into values; anything else keeps the control visible.
      let js = ''
      let index = 0
      const source = String(expression).replace(/\.value\b/g, '.__dshValue')
      while (index < source.length) {
        const ch = source[index]
        if (/\s/.test(ch)) { index++; continue }
        if ('()!&|<>='.includes(ch)) { js += ch; index++; continue }
        if (ch === "'" || ch === '"') {
          let end = index + 1
          while (end < source.length && source[end] !== ch) {
            if (source[end] === '\\') end++
            end++
          }
          if (end >= source.length) return true
          const literal = source.slice(index, end + 1)
          if (/[^\x20-\x7e]/.test(literal)) return true
          const quoted = literal.slice(1, -1).replace(/\\(?![\\'"])/g, '\\\\')
          js += quoted === literal.slice(1, -1) ? literal : JSON.stringify(quoted.replace(/\\'/g, "'").replace(/\\"/g, '"'))
          index = end + 1
          continue
        }
        const match = /^(true|false|null|-?\d+(?:\.\d+)?|[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)?)/.exec(source.slice(index))
        if (!match) return true
        const token = match[0]
        index += token.length
        if (token === 'true' || token === 'false' || token === 'null' || /^-?\d/.test(token)) {
          js += token
        } else if (token.includes('.__dshValue')) {
          const name = token.replace(/\.__dshValue$/, '')
          js += '__v(' + JSON.stringify(name) + ')'
        } else {
          js += token
        }
      }
      try {
        const lookup = (name) => values && Object.prototype.hasOwnProperty.call(values, name)
          ? values[name]
          : undefined
        const wrapped = js.replace(/([A-Za-z_$][\w$]*)\.__dshValue\b/g, (whole, name) => '__v(' + JSON.stringify(name) + ')')
        return Function('__v', 'return (' + wrapped + ') === true')(lookup)
      } catch { return true }
    }

    // Soft, theme-aware Monet tint for the composer: colors come from the
    // current wallpaper preview, then each surface is checked against the
    // theme's primary and secondary text colors before it is applied.
    const MONET_FALLBACK = [
      { r: 137, g: 157, b: 210 },
      { r: 213, g: 166, b: 186 },
    ]

    function rgbToHsl(r, g, b) {
      const rn = r / 255
      const gn = g / 255
      const bn = b / 255
      const max = Math.max(rn, gn, bn)
      const min = Math.min(rn, gn, bn)
      const l = (max + min) / 2
      if (max === min) return [0, 0, l]
      const d = max - min
      const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
      let h
      if (max === rn) h = ((gn - bn) / d + (gn < bn ? 6 : 0)) / 6
      else if (max === gn) h = ((bn - rn) / d + 2) / 6
      else h = ((rn - gn) / d + 4) / 6
      return [h * 360, s, l]
    }

    function hslToRgb(h, s, l) {
      const hue = ((h % 360) + 360) % 360 / 360
      if (s === 0) {
        const v = Math.round(l * 255)
        return { r: v, g: v, b: v }
      }
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s
      const p = 2 * l - q
      const channel = (t) => {
        let x = t
        if (x < 0) x += 1
        if (x > 1) x -= 1
        if (x < 1 / 6) return p + (q - p) * 6 * x
        if (x < 1 / 2) return q
        if (x < 2 / 3) return p + (q - p) * (2 / 3 - x) * 6
        return p
      }
      return {
        r: Math.round(channel(hue + 1 / 3) * 255),
        g: Math.round(channel(hue) * 255),
        b: Math.round(channel(hue - 1 / 3) * 255),
      }
    }

    function normalizeSwatch(color) {
      const [h, s, l] = rgbToHsl(color.r, color.g, color.b)
      return hslToRgb(h, Math.max(0.22, Math.min(0.58, s * 0.92 || 0.3)), Math.max(0.42, Math.min(0.6, l || 0.52)))
    }

    function mixRgb(a, b, t) {
      return {
        r: Math.round(a.r + (b.r - a.r) * t),
        g: Math.round(a.g + (b.g - a.g) * t),
        b: Math.round(a.b + (b.b - a.b) * t),
      }
    }

    function rgbString(color) {
      return 'rgb(' + color.r + ', ' + color.g + ', ' + color.b + ')'
    }

    function relativeLuminance(color) {
      const channels = [color.r, color.g, color.b].map((value) => {
        const v = value / 255
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
      })
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
    }

    function contrastRatio(a, b) {
      const la = relativeLuminance(a)
      const lb = relativeLuminance(b)
      return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05)
    }

    function parseComputedColor(value) {
      const match = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(String(value || ''))
      if (!match) return null
      return {
        r: Math.round(Number(match[1])),
        g: Math.round(Number(match[2])),
        b: Math.round(Number(match[3])),
      }
    }

    function resolveCssColor(expression) {
      if (typeof document === 'undefined' || !document.body) return null
      const probe = document.createElement('span')
      probe.style.cssText = 'position:fixed;left:-9999px;top:-9999px;visibility:hidden;pointer-events:none;color:' + expression
      document.body.appendChild(probe)
      const color = parseComputedColor(getComputedStyle(probe).color)
      probe.remove()
      return color
    }

    function readMonetContext() {
      // Measure the theme's own tokens, not the palette this plugin wrote back
      // to the same variables on a previous refresh. Disabling the plugin
      // stylesheet is synchronous and is reverted before the browser paints.
      const sheets = []
      for (const style of document.querySelectorAll('style[data-dsh-wallpaper-style]')) {
        try {
          if (style.sheet && !style.sheet.disabled) {
            style.sheet.disabled = true
            sheets.push(style.sheet)
          }
        } catch (_) {}
      }
      try {
        const dark = document.body.hasAttribute('data-ds-dark-theme')
        const textPrimary = resolveCssColor('var(--dsw-alias-label-primary)') || (dark ? { r: 249, g: 250, b: 251 } : { r: 15, g: 17, b: 21 })
        const textSecondary = resolveCssColor('var(--dsw-alias-label-secondary)') || (dark ? { r: 190, g: 196, b: 205 } : { r: 90, g: 98, b: 112 })
        return {
          dark,
          paper: resolveCssColor('var(--dsw-alias-bg-layer-1)') || (dark ? { r: 24, g: 26, b: 32 } : { r: 255, g: 255, b: 255 }),
          textPrimary,
          textSecondary,
          textTertiary: resolveCssColor('var(--dsw-alias-label-tertiary)') || textSecondary,
          textCaption: resolveCssColor('var(--dsw-alias-label-caption)') || textSecondary,
          border: resolveCssColor('var(--dsw-alias-border-l2)') || (dark ? { r: 74, g: 78, b: 88 } : { r: 210, g: 214, b: 220 }),
        }
      } finally {
        for (const sheet of sheets) sheet.disabled = false
      }
    }

    function extractMonetColors(url) {
      return new Promise((resolve, reject) => {
        const image = new Image()
        image.decoding = 'async'
        image.onload = () => {
          try {
            if (!image.naturalWidth || !image.naturalHeight) throw new Error('empty preview')
            const width = 48
            const height = Math.max(1, Math.min(48, Math.round(width * image.naturalHeight / image.naturalWidth)))
            const canvas = document.createElement('canvas')
            canvas.width = width
            canvas.height = height
            const context = canvas.getContext('2d', { willReadFrequently: true })
            if (!context) throw new Error('canvas unavailable')
            context.drawImage(image, 0, 0, width, height)
            const pixels = context.getImageData(0, 0, width, height).data
            const buckets = new Map()
            for (let index = 0; index < pixels.length; index += 4) {
              if (pixels[index + 3] < 200) continue
              const r = pixels[index]
              const g = pixels[index + 1]
              const b = pixels[index + 2]
              const [h, s, l] = rgbToHsl(r, g, b)
              if (s < 0.12 || l < 0.08 || l > 0.94) continue
              const bin = Math.floor(h / 24) % 15
              const weight = (0.35 + s) * Math.max(0.1, 1 - Math.abs(l - 0.52) * 1.1)
              const bucket = buckets.get(bin) || { weight: 0, r: 0, g: 0, b: 0 }
              bucket.weight += weight
              bucket.r += r * weight
              bucket.g += g * weight
              bucket.b += b * weight
              buckets.set(bin, bucket)
            }
            const ranked = Array.from(buckets.values())
              .sort((a, b) => b.weight - a.weight)
              .slice(0, 5)
              .map((bucket) => ({ r: Math.round(bucket.r / bucket.weight), g: Math.round(bucket.g / bucket.weight), b: Math.round(bucket.b / bucket.weight) }))
            if (!ranked.length) throw new Error('preview has no usable color')
            const primary = normalizeSwatch(ranked[0])
            const primaryHue = rgbToHsl(primary.r, primary.g, primary.b)[0]
            const different = ranked.slice(1).find((candidate) => {
              const hue = rgbToHsl(candidate.r, candidate.g, candidate.b)[0]
              const delta = Math.abs(hue - primaryHue)
              return Math.min(delta, 360 - delta) >= 40
            })
            const secondarySource = different || hslToRgb(primaryHue + 34, 0.35, 0.5)
            resolve([primary, normalizeSwatch(secondarySource)])
          } catch (error) {
            reject(error)
          }
        }
        image.onerror = () => reject(new Error('preview image unavailable'))
        image.src = url
      })
    }

    function safeTint(paper, color, startWeight, roles) {
      const maxWeight = Math.max(0, Math.min(0.4, startWeight))
      const steps = Math.ceil(maxWeight / 0.02)
      for (let step = 0; step <= steps; step += 1) {
        const weight = Math.max(0, maxWeight - step * 0.02)
        const tint = mixRgb(paper, color, weight)
        if (roles.every((role) => {
          // Some DSH themes ship secondary text whose baseline contrast is
          // already below our target (0.2.2's caption is one such token). Stay
          // near that baseline instead of forcing the surface back to paper.
          const baseline = contrastRatio(paper, role.text)
          const required = Math.min(role.min, Math.max(1, baseline - 0.1))
          return contrastRatio(tint, role.text) >= required
        })) return { color: tint, weight }
        if (weight === 0) break
      }
      return { color: paper, weight: 0 }
    }

    function buildMonetTheme(colors, context) {
      const primary = normalizeSwatch(colors[0] || MONET_FALLBACK[0])
      const secondary = normalizeSwatch(colors[1] || colors[0] || MONET_FALLBACK[1])
      let chosen = null
      for (let weight = 0.26; weight >= 0.0801; weight -= 0.02) {
        const start = mixRgb(context.paper, primary, weight)
        const end = mixRgb(context.paper, secondary, weight)
        const middle = mixRgb(start, end, 0.5)
        const points = [start, middle, end]
        if (points.every((color) => contrastRatio(color, context.textPrimary) >= 7 && contrastRatio(color, context.textSecondary) >= 4.5)) {
          chosen = { weight, start, middle, end }
          break
        }
      }
      if (!chosen) chosen = { weight: 0, start: context.paper, middle: context.paper, end: context.paper }
      const border = mixRgb(context.border, primary, chosen.weight > 0 ? 0.4 : 0)
      const shadowBase = context.dark ? { r: 0, g: 0, b: 0 } : mixRgb(context.paper, primary, 0.24)
      const shadowA = context.dark ? 0.42 : 0.18
      const shadowB = context.dark ? 0.28 : 0.09
      const roles = [
        { text: context.textPrimary, min: 7 },
        { text: context.textSecondary, min: 4.5 },
        { text: context.textTertiary, min: 3.2 },
        { text: context.textCaption, min: 3 },
      ]
      const core = chosen.weight
      const layer1 = safeTint(context.paper, primary, core * 0.62, roles)
      const layer2 = safeTint(context.paper, secondary, core * 0.74, roles)
      const layer3 = safeTint(context.paper, primary, core * 0.88, roles)
      const card = safeTint(context.paper, secondary, core * 0.96, roles)
      const cardHover = safeTint(context.paper, primary, core * 1.1, roles)
      const cardTile = safeTint(context.paper, primary, core * 1.2, roles)
      const buttonRoles = roles.slice(0, 2)
      const button = safeTint(context.paper, primary, core * 0.94, buttonRoles)
      const buttonHover = safeTint(context.paper, primary, core * 1.08, buttonRoles)
      const sidebarAction = safeTint(context.paper, primary, core * 1.08, buttonRoles)
      const sidebarActionHover = safeTint(context.paper, primary, core * 1.22, buttonRoles)
      const input = safeTint(context.paper, secondary, core * 0.82, roles)
      const overlay = safeTint(context.paper, secondary, core * 0.66, roles)
      return {
        surface: 'linear-gradient(135deg, ' + rgbString(chosen.start) + ' 0%, ' + rgbString(chosen.middle) + ' 52%, ' + rgbString(chosen.end) + ' 100%)',
        border: rgbString(border),
        shadow: '0 14px 36px rgba(' + shadowBase.r + ', ' + shadowBase.g + ', ' + shadowBase.b + ', ' + shadowA + '), 0 2px 8px rgba(' + shadowBase.r + ', ' + shadowBase.g + ', ' + shadowBase.b + ', ' + shadowB + ')',
        weight: chosen.weight,
        tokens: {
          layer1: rgbString(layer1.color),
          layer2: rgbString(layer2.color),
          layer3: rgbString(layer3.color),
          cardFill: rgbString(card.color),
          cardFillHover: rgbString(cardHover.color),
          cardTileFill: rgbString(cardTile.color),
          buttonElevated: rgbString(button.color),
          buttonFloatingHover: rgbString(buttonHover.color),
          sidebarAction: rgbString(sidebarAction.color),
          sidebarActionHover: rgbString(sidebarActionHover.color),
          inputMajor: rgbString(input.color),
          overlay: rgbString(overlay.color),
        },
      }
    }

    const CSS = `
body.dshwp-wallpaper-on {
  background: transparent !important;
}
body.dshwp-wallpaper-on #root { position: relative; z-index: 1; }
body.dshwp-wallpaper-on [data-composer-card] {
  background: var(--dshwp-composer-surface, var(--dsw-specific-input-major)) !important;
  box-shadow: var(--dshwp-composer-shadow, var(--dsw-elevation-soft)) !important;
  --dsw-elevation-stroke-color: var(--dshwp-composer-border, var(--dsw-alias-border-l2)) !important;
  transition: background 280ms ease, box-shadow 280ms ease;
}
body.dshwp-wallpaper-on [data-slot="sidebar.session.action"] button {
  background: var(--dshwp-sidebar-action, var(--dsw-alias-button-elevated-fill)) !important;
}
@media (hover: hover) {
  body.dshwp-wallpaper-on [data-slot="sidebar.session.action"] button:hover {
    background: var(--dshwp-sidebar-action-hover, var(--dsw-alias-button-floating-hover)) !important;
  }
}
.dshwp-layer {
  position: fixed; inset: 0; z-index: 0; overflow: hidden; pointer-events: none;
  background: #090b10; contain: strict;
}
.dshwp-layer__media {
  position: absolute; display: block; border: 0; pointer-events: none;
  inset: 0; width: 100%; height: 100%;
  object-fit: cover; object-position: center;
}
.dshwp-layer.is-blurred .dshwp-layer__media {
  inset: calc(var(--dshwp-blur, 0px) * -3);
  width: calc(100% + var(--dshwp-blur, 0px) * 6);
  height: calc(100% + var(--dshwp-blur, 0px) * 6);
  filter: blur(var(--dshwp-blur, 0px));
}
.dshwp-scrim {
  position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(to bottom, rgba(5, 8, 14, 0.04), rgba(5, 8, 14, 0.20));
}
.dshwp-page { display: flex; flex-direction: column; gap: 20px; max-width: 720px; color: var(--dsw-alias-label-primary); container-type: inline-size; padding-bottom: 8px; }
.dshwp-heading { display: flex; flex-direction: column; gap: 6px; }
.dshwp-title { margin: 0; font-size: 16px; line-height: 24px; font-weight: 500; color: var(--dsw-alias-label-primary); }
.dshwp-intro { margin: 0; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary); }
.dshwp-panel { box-sizing: border-box; display: flex; flex-direction: column; gap: 14px; padding: 16px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 14px; background: var(--dsw-alias-bg-layer-1); }
.dshwp-status-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; }
.dshwp-status { margin: 0; flex: 1 1 260px; min-width: 0; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary); }
.dshwp-status.is-error { color: var(--dsw-alias-state-error-primary); }
.dshwp-status-actions { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.dshwp-enable { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-primary); white-space: nowrap; }
.dshwp-btn { box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 32px; padding: 0 12px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; background: transparent; color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; line-height: 20px; cursor: pointer; white-space: nowrap; }
.dshwp-btn:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent); }
.dshwp-btn:disabled { cursor: default; opacity: 0.55; }
.dshwp-btn.is-primary { border-color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-bg-layer-1); }
.dshwp-btn.is-primary:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 88%, var(--dsw-alias-label-primary)); }
.dshwp-switch { box-sizing: border-box; position: relative; flex: none; width: 40px; height: 24px; padding: 0; border: 1px solid var(--dsw-alias-border-l2); border-radius: 999px; background: color-mix(in srgb, var(--dsw-alias-label-primary) 10%, transparent); cursor: pointer; transition: background-color 160ms ease, border-color 160ms ease; }
.dshwp-switch.is-on { border-color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-brand-primary); }
.dshwp-switch:disabled { cursor: default; opacity: 0.45; }
.dshwp-switch__knob { position: absolute; top: 2px; left: 2px; width: 18px; height: 18px; border-radius: 50%; background: var(--dsw-alias-bg-layer-1); transition: transform 160ms ease, background-color 160ms ease; }
.dshwp-switch.is-on .dshwp-switch__knob { transform: translateX(16px); }
.dshwp-option { display: flex; align-items: center; justify-content: space-between; gap: 20px; }
.dshwp-option + .dshwp-option { padding-top: 14px; border-top: 1px solid var(--dsw-alias-border-l1); }
.dshwp-option__text { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
.dshwp-option__label { font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-primary); }
.dshwp-option__hint { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.dshwp-options.is-disabled .dshwp-option__label, .dshwp-options.is-disabled .dshwp-option__hint { color: var(--dsw-alias-label-secondary); }
.dshwp-fps { display: inline-flex; align-items: center; gap: 4px; padding: 3px; border-radius: 10px; background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent); }
.dshwp-fps__item { box-sizing: border-box; min-width: 48px; height: 30px; padding: 0 10px; border: 1px solid transparent; border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 13px; line-height: 20px; cursor: pointer; }
.dshwp-fps__item:hover:not(:disabled) { color: var(--dsw-alias-label-primary); }
.dshwp-fps__item.is-active { border-color: var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); }
.dshwp-fps__item:disabled { cursor: default; opacity: 0.55; }
.dshwp-option--slider { flex-wrap: wrap; row-gap: 10px; }
.dshwp-option--slider .dshwp-option__text { flex: 1 1 220px; }
.dshwp-slider { flex: 0 0 auto; display: flex; align-items: center; gap: 10px; }
.dshwp-slider__input { -webkit-appearance: none; appearance: none; width: 156px; height: 22px; margin: 0; padding: 0; background: transparent; cursor: pointer; }
.dshwp-slider__input::-webkit-slider-runnable-track { height: 4px; border-radius: 999px; background: color-mix(in srgb, var(--dsw-alias-label-primary) 16%, transparent); }
.dshwp-slider__input::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; box-sizing: border-box; width: 16px; height: 16px; margin-top: -6px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 50%; background: var(--dsw-alias-bg-layer-1); cursor: grab; }
.dshwp-slider__input:active::-webkit-slider-thumb { cursor: grabbing; }
.dshwp-slider__input:disabled { cursor: default; opacity: 0.5; }
.dshwp-slider__value { min-width: 48px; text-align: right; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; white-space: nowrap; }
.dshwp-banner { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px; border: 1px solid color-mix(in srgb, var(--dsw-alias-state-warn-primary) 40%, var(--dsw-alias-border-l1)); border-radius: 10px; background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 8%, transparent); color: var(--dsw-alias-label-primary); font-size: 13px; line-height: 20px; }
.dshwp-banner.is-error { border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 40%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, transparent); }
.dshwp-tabs { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; padding-top: 2px; }
.dshwp-tab { box-sizing: border-box; display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 11px; border: 1px solid var(--dsw-alias-border-l1); border-radius: 9px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 13px; line-height: 20px; cursor: pointer; white-space: nowrap; }
.dshwp-tab:hover { color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent); }
.dshwp-tab.is-active { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 45%, var(--dsw-alias-border-l1)); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, transparent); color: var(--dsw-alias-brand-primary); }
.dshwp-tab__count { font-size: 11px; line-height: 16px; opacity: 0.72; font-variant-numeric: tabular-nums; }
.dshwp-hint-line { margin: 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.dshwp-controls { gap: 12px; }
.dshwp-controls__toggle { display: flex; align-items: center; justify-content: space-between; gap: 12px; width: 100%; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
.dshwp-controls__group { display: flex; flex-direction: column; gap: 12px; padding-top: 14px; border-top: 1px solid var(--dsw-alias-border-l1); }
.dshwp-controls__group:first-of-type { padding-top: 0; border-top: 0; }
.dshwp-controls__group-title { font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); letter-spacing: 0.02em; }
.dshwp-control-row { align-items: flex-start; padding-top: 0 !important; border-top: 0 !important; }
.dshwp-control-row__input { flex: 0 0 auto; max-width: 58%; display: flex; align-items: center; justify-content: flex-end; gap: 8px; }
.dshwp-control-row__input .dshwp-input { box-sizing: border-box; min-height: 32px; max-width: 220px; padding: 4px 8px; border: 1px solid var(--dsw-alias-border-l2); border-radius: 8px; background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); font: inherit; font-size: 13px; }
.dshwp-control-row__input .dshwp-input:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 1px; }
.dshwp-select { min-width: 120px; }
.dshwp-color { display: inline-flex; align-items: center; gap: 8px; }
.dshwp-color__picker { width: 44px; height: 32px; padding: 2px; cursor: pointer; }
.dshwp-color__value { max-width: 110px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 11px; color: var(--dsw-alias-label-secondary); }
.dshwp-controls__footer { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--dsw-alias-border-l1); }
.dshwp-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 12px; align-items: start; }
.dshwp-card { min-width: 0; display: flex; flex-direction: column; border: 1px solid var(--dsw-alias-border-l1); border-radius: 12px; background: var(--dsw-alias-bg-layer-1); overflow: hidden; transition: border-color 160ms ease; }
.dshwp-card:hover { border-color: var(--dsw-alias-border-l2); }
.dshwp-card.is-active { border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 58%, var(--dsw-alias-border-l1)); }
.dshwp-thumb { position: relative; display: block; width: 100%; aspect-ratio: 16 / 9; padding: 0; border: 0; overflow: hidden; background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, var(--dsw-alias-bg-layer-1)); cursor: pointer; }
.dshwp-thumb img { display: block; width: 100%; height: 100%; object-fit: cover; transition: transform 260ms ease; }
.dshwp-thumb:hover img { transform: scale(1.025); }
.dshwp-thumb__empty { display: flex; align-items: center; justify-content: center; width: 100%; height: 100%; padding: 12px; box-sizing: border-box; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.dshwp-badge { position: absolute; left: 8px; bottom: 8px; max-width: calc(100% - 16px); padding: 2px 7px; border-radius: 6px; background: color-mix(in srgb, var(--dsw-alias-bg-overlay) 88%, transparent); color: var(--dsw-alias-label-primary); font-size: 11px; line-height: 17px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; backdrop-filter: blur(8px); }
.dshwp-card__foot { display: flex; align-items: center; gap: 8px; min-height: 42px; padding: 6px 8px 6px 10px; box-sizing: border-box; }
.dshwp-card__title { flex: 1 1 auto; min-width: 0; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-primary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dshwp-card__use { flex: none; height: 28px; padding: 0 9px; border: 1px solid transparent; border-radius: 7px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 12px; line-height: 18px; cursor: pointer; white-space: nowrap; }
.dshwp-card__use:hover:not(:disabled) { color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent); }
.dshwp-card__use.is-active { color: var(--dsw-alias-brand-primary); background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent); border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent); opacity: 1; cursor: default; }
.dshwp-empty { display: flex; align-items: center; justify-content: center; min-height: 128px; padding: 24px; box-sizing: border-box; border: 1px dashed var(--dsw-alias-border-l1); border-radius: 12px; color: var(--dsw-alias-label-secondary); font-size: 13px; line-height: 20px; text-align: center; }
.dshwp-skeleton { height: 150px; border-radius: 12px; background: linear-gradient(100deg, var(--dsw-alias-bg-layer-1) 20%, color-mix(in srgb, var(--dsw-alias-label-primary) 7%, var(--dsw-alias-bg-layer-1)) 40%, var(--dsw-alias-bg-layer-1) 60%); background-size: 220% 100%; animation: dshwp-shimmer 1.4s linear infinite; border: 1px solid var(--dsw-alias-border-l1); }
@keyframes dshwp-shimmer { from { background-position: 120% 0; } to { background-position: -120% 0; } }
.dshwp-footnote { margin: 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-secondary); }
.dshwp-page button:focus-visible, .dshwp-page input:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
@container (max-width: 430px) {
  .dshwp-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .dshwp-card__foot { padding-left: 8px; }
  .dshwp-option { align-items: flex-start; }
  .dshwp-slider { flex: 1 1 100%; width: 100%; }
  .dshwp-slider__input { flex: 1 1 auto; width: auto; min-width: 0; }
}
@container (max-width: 320px) {
  .dshwp-grid { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  .dshwp-skeleton { animation: none; }
  .dshwp-thumb img, .dshwp-switch, .dshwp-switch__knob, .dshwp-card, body.dshwp-wallpaper-on [data-composer-card] { transition: none; }
  .dshwp-thumb:hover img { transform: none; }
}
`

    function WallpaperIcon({ size }) {
      const px = size || 18
      return h('svg', {
        width: px, height: px, viewBox: '0 0 36 36', fill: 'none', 'aria-hidden': true,
        style: { display: 'block', flex: 'none' },
      },
      h('rect', { x: 4.5, y: 6, width: 27, height: 24, rx: 6, stroke: 'currentColor', strokeWidth: 2.2 }),
      h('path', { d: 'M4.5 25.5 12 18l5.5 5.2L22 19l9.5 8.5', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' }),
      h('circle', { cx: 14, cy: 13, r: 2.5, fill: 'currentColor' }))
    }

    function Switch({ checked, onChange, label, disabled }) {
      return h('button', {
        type: 'button',
        role: 'switch',
        'aria-checked': checked ? 'true' : 'false',
        'aria-label': label,
        disabled: Boolean(disabled),
        className: 'dshwp-switch' + (checked ? ' is-on' : ''),
        onClick: () => onChange(!checked),
      }, h('span', { className: 'dshwp-switch__knob' }))
    }

    function WallpaperCard({ item, t, active, onApply }) {
      const [failed, setFailed] = React.useState(false)
      React.useEffect(() => { setFailed(false) }, [item.id, item.preview])
      const thumbUrl = '/dsh-wallpaper/thumb/' + encodeURIComponent(item.id) + '?v=' + encodeURIComponent(item.preview || '')
      const usable = Boolean(item.hasPreview) && !failed
      return h('article', { className: 'dshwp-card' + (active ? ' is-active' : '') },
        h('button', {
          type: 'button',
          className: 'dshwp-thumb',
          'aria-label': translate(t, 'useNamed', { title: item.title }),
          title: translate(t, 'useNamed', { title: item.title }),
          onClick: () => onApply(item.id),
        },
        usable
          ? h('img', { src: thumbUrl, alt: '', loading: 'lazy', decoding: 'async', draggable: false, onError: () => setFailed(true) })
          : h('span', { className: 'dshwp-thumb__empty' }, t('previewUnavailable')),
        h('span', { className: 'dshwp-badge' }, t('kind_' + item.kind))),
        h('div', { className: 'dshwp-card__foot' },
          h('div', { className: 'dshwp-card__title', title: item.title }, item.title),
          h('button', {
            type: 'button',
            className: 'dshwp-card__use' + (active ? ' is-active' : ''),
            disabled: active,
            onClick: () => onApply(item.id),
          }, active ? t('inUse') : t('use'))))
    }

    function SceneControls({ store, ctx, snap }) {
      const t = useLocale(ctx)
      const item = snap.item
      const isScene = Boolean(item && item.kind === 'scene')
      const [open, setOpen] = React.useState(true)
      const [rebuilding, setRebuilding] = React.useState(false)
      React.useEffect(() => {
        if (!rebuilding) return undefined
        const timer = window.setTimeout(() => setRebuilding(false), 2500)
        return () => window.clearTimeout(timer)
      }, [rebuilding])
      React.useEffect(() => {
        if (isScene && item) store.loadControls(item.id).catch(() => {})
      }, [isScene, item && item.id, store])
      const properties = snap.controlsProperties || []
      const values = snap.controlsValues || {}
      const visibleGroups = {}
      const groupOrder = ['camera', 'audio', 'text', 'mouse', 'music', 'general', 'more']
      for (const definition of properties) {
        if (!propertyCondition(definition, values)) continue
        const group = groupOrder.includes(definition.group) ? definition.group : 'general'
        if (!visibleGroups[group]) visibleGroups[group] = []
        visibleGroups[group].push(definition)
      }
      const changedCount = properties.filter((definition) => {
        if (!Object.prototype.hasOwnProperty.call(values, definition.name)) return false
        return definition.type === 'slider'
          ? Number(values[definition.name]) !== Number(definition.default)
          : String(values[definition.name]) !== String(definition.default)
      }).length

      const setValue = (definition, rawValue) => {
        if (!isScene || !item) return
        const next = { ...values, [definition.name]: rawValue }
        setRebuilding(true)
        store.saveControls(item.id, next).catch(() => {})
      }
      const reset = () => {
        if (!isScene || !item) return
        setRebuilding(true)
        store.saveControls(item.id, {}).catch(() => {})
      }
      const renderInput = (definition) => {
        const value = Object.prototype.hasOwnProperty.call(values, definition.name) ? values[definition.name] : definition.default
        if (definition.type === 'bool') {
          return h(Switch, {
            checked: value === true,
            label: definition.text,
            onChange: (next) => setValue(definition, next),
          })
        }
        if (definition.type === 'slider') {
          const number = Number(value)
          return h('div', { className: 'dshwp-slider' },
            h('input', {
              type: 'range',
              className: 'dshwp-slider__input',
              min: definition.min,
              max: definition.max,
              step: definition.step,
              value: Number.isFinite(number) ? number : definition.default,
              'aria-label': definition.text,
              'aria-valuetext': String(value),
              onChange: (event) => setValue(definition, Number(event.target.value)),
            }),
            h('span', { className: 'dshwp-slider__value', 'aria-hidden': 'true' }, String(value)))
        }
        if (definition.type === 'combo') {
          return h('select', {
            className: 'dshwp-input dshwp-select',
            'aria-label': definition.text,
            value: String(value === undefined ? definition.default : value),
            onChange: (event) => setValue(definition, event.target.value),
          }, definition.options.map((option) => h('option', {
            key: String(option.value),
            value: String(option.value),
          }, option.label || String(option.value))))
        }
        if (definition.type === 'color') {
          return h('div', { className: 'dshwp-color' },
            h('input', {
              type: 'color',
              className: 'dshwp-input dshwp-color__picker',
              'aria-label': definition.text,
              value: colorToHex(value),
              onChange: (event) => {
                const next = hexToColor(event.target.value)
                if (next !== null) setValue(definition, next)
              },
            }),
            h('code', { className: 'dshwp-color__value' }, String(value)))
        }
        if (definition.type === 'textinput') {
          return h('input', {
            type: 'text',
            className: 'dshwp-input',
            maxLength: 300,
            'aria-label': definition.text,
            value: String(value === undefined ? definition.default : value),
            onChange: (event) => setValue(definition, String(event.target.value)),
          })
        }
        return h('span', { className: 'dshwp-option__hint' }, t('controlsUnsupported'))
      }

      let body
      if (!isScene) {
        body = null
      } else if (snap.controlsLoading) {
        body = h('p', { className: 'dshwp-hint-line' }, t('controlsLoading'))
      } else if (snap.controlsError) {
        body = h('div', { className: 'dshwp-banner is-error', role: 'alert' },
          h('span', null, t('controlsLoadFailed')),
          h('button', {
            type: 'button',
            className: 'dshwp-btn',
            onClick: () => store.loadControls(item.id).catch(() => {}),
          }, t('retry')))
      } else if (properties.length === 0) {
        body = h('p', { className: 'dshwp-hint-line' }, t('controlsEmpty'))
      } else {
        body = h(React.Fragment, null,
          groupOrder.map((group) => {
            const defs = visibleGroups[group]
            if (!defs || defs.length === 0) return null
            return h('div', { className: 'dshwp-controls__group', key: group },
              h('div', { className: 'dshwp-controls__group-title' }, t('controlsGroup_' + group)),
              defs.map((definition) => {
                const value = Object.prototype.hasOwnProperty.call(values, definition.name) ? values[definition.name] : definition.default
                return h('div', { className: 'dshwp-option dshwp-control-row', key: definition.name },
                  h('div', { className: 'dshwp-option__text' },
                    h('div', { className: 'dshwp-option__label' }, definition.text || definition.name),
                    h('div', { className: 'dshwp-option__hint' },
                      definition.type === 'slider'
                        ? (Number(value) === Number(definition.default) ? '' : translate(t, 'controlsChanged', { count: 1 }))
                        : (String(value) === String(definition.default) ? '' : translate(t, 'controlsChanged', { count: 1 })))),
                  h('div', { className: 'dshwp-control-row__input' }, renderInput(definition)))
              }))
          }),
          h('div', { className: 'dshwp-controls__footer' },
            h('span', { className: 'dshwp-hint-line' },
              changedCount > 0 ? translate(t, 'controlsChanged', { count: changedCount }) : t('controlsHint')),
            h('button', {
              type: 'button',
              className: 'dshwp-btn',
              disabled: changedCount === 0,
              onClick: reset,
            }, t('controlsReset'))))
      }

      if (!isScene) return null
      return h('section', { className: 'dshwp-panel dshwp-options dshwp-controls', 'aria-label': t('controlsTitle') },
        h('button', {
          type: 'button',
          className: 'dshwp-controls__toggle',
          'aria-expanded': open ? 'true' : 'false',
          onClick: () => setOpen(!open),
        },
        h('span', { className: 'dshwp-option__label' }, t('controlsTitle')),
        h('span', { className: 'dshwp-hint-line' }, open ? '−' : '+')),
        h('p', { className: 'dshwp-hint-line' }, t('controlsHint')),
        !snap.sceneLive ? h('p', { className: 'dshwp-hint-line' }, t('controlsNoLive')) : null,
        rebuilding ? h('p', { className: 'dshwp-hint-line', role: 'status' }, t('controlsReloading')) : null,
        open ? body : null)
    }

    function Backdrop({ store }) {
      const snap = useStore(store)
      const videoRef = React.useRef(null)
      const frameRef = React.useRef(null)
      const [monet, setMonet] = React.useState(null)
      const visible = snap.visible
      const item = snap.item

      React.useEffect(() => {
        if (snap.enabled && !snap.scanned && !snap.scanning) store.scan(false).catch(() => {})
      }, [snap.enabled, snap.scanned, snap.scanning, store])

      React.useEffect(() => {
        if (!visible) return undefined
        document.body.classList.add('dshwp-wallpaper-on')
        return () => { document.body.classList.remove('dshwp-wallpaper-on') }
      }, [visible])

      const sceneLive = Boolean(item && item.kind === 'scene' && snap.sceneLive)
      const scenePlaying = sceneLive && !snap.loadError

      React.useEffect(() => {
        if (!item || item.kind !== 'scene') return undefined
        store.loadControls(item.id).catch(() => {})
        return undefined
      }, [item && item.id, item && item.kind, store])

      React.useEffect(() => {
        if (!scenePlaying) return
        const frame = frameRef.current
        if (!frame || !frame.contentWindow || !snap.controlsProperties || snap.controlsProperties.length === 0) return
        const definitions = {}
        for (const definition of snap.controlsProperties) {
          const entry = {
            type: definition.type,
            value: definition.default,
          }
          for (const key of ['text', 'min', 'max', 'step', 'precision', 'fraction', 'options', 'order', 'condition']) {
            if (definition[key] !== undefined) entry[key] = definition[key]
          }
          definitions[definition.name] = entry
        }
        frame.contentWindow.postMessage({
          source: 'dsh-wallpaper-host',
          type: 'scene-controls',
          definitions,
          values: snap.controlsValues || {},
        }, window.location.origin)
      }, [scenePlaying, item && item.id, snap.controlsProjectId, snap.controlsProperties, snap.attempt])

      React.useEffect(() => {
        if (!scenePlaying) return
        const frame = frameRef.current
        if (!frame || !frame.contentWindow || !snap.controlsProperties || snap.controlsProperties.length === 0) return
        const timer = window.setTimeout(() => {
          frame.contentWindow.postMessage({
            source: 'dsh-wallpaper-host',
            type: 'properties',
            values: snap.controlsValues || {},
          }, window.location.origin)
        }, 140)
        return () => window.clearTimeout(timer)
      }, [scenePlaying, item && item.id, snap.controlsValues])

      React.useEffect(() => {
        if (!visible || !item) return undefined
        const video = videoRef.current
        const frame = frameRef.current
        const syncPlayback = () => {
          const hidden = document.hidden
          if (item.kind === 'video' && video) {
            if (hidden) video.pause()
            else video.play().catch(() => {})
          } else if (item.kind === 'scene' && scenePlaying && frame && frame.contentWindow) {
            frame.contentWindow.postMessage({ source: 'dsh-wallpaper-host', type: hidden ? 'pause' : 'resume' }, window.location.origin)
          }
        }
        syncPlayback()
        document.addEventListener('visibilitychange', syncPlayback)
        return () => document.removeEventListener('visibilitychange', syncPlayback)
      }, [visible, item, scenePlaying, snap.attempt])

      React.useEffect(() => {
        if (!scenePlaying) return
        const frame = frameRef.current
        if (frame && frame.contentWindow) {
          frame.contentWindow.postMessage({ source: 'dsh-wallpaper-host', type: 'fps', fps: snap.fps }, window.location.origin)
        }
      }, [scenePlaying, snap.fps, item && item.id, snap.attempt])

      React.useEffect(() => {
        if (!scenePlaying) return undefined
        let settled = false
        let heartbeat = 0
        let timeout = 0
        const frame = frameRef.current
        const send = (data) => {
          if (frame && frame.contentWindow) frame.contentWindow.postMessage({ source: 'dsh-wallpaper-host', ...data }, window.location.origin)
        }
        const clearTimers = () => {
          if (heartbeat) { window.clearInterval(heartbeat); heartbeat = 0 }
          if (timeout) { window.clearTimeout(timeout); timeout = 0 }
        }
        const onMessage = (event) => {
          if (!frame || event.source !== frame.contentWindow) return
          const data = event.data
          if (!data || data.source !== 'dsh-wallpaper-scene') return
          if (data.state === 'ready') {
            settled = true
            clearTimers()
            // Aula re-syncs visibility after the scene reports ready. This
            // covers a wallpaper that finished loading while the page was
            // already hidden.
            send({ type: document.hidden ? 'pause' : 'resume' })
          } else if (data.state === 'pong') {
            // The wrapper answers pings before the scene's first frame is
            // ready. Treat this only as "the iframe is alive"; it must not
            // cancel the load timeout or hide a stalled scene.
          } else if (data.state === 'error') {
            clearTimers()
            store.reportLoadError(String(data.detail || 'scene-error'))
          }
        }
        window.addEventListener('message', onMessage)
        heartbeat = window.setInterval(() => { if (!settled) send({ type: 'ping' }) }, SCENE_PING_MS)
        timeout = window.setTimeout(() => {
          if (!settled) {
            clearTimers()
            store.reportLoadError('scene-timeout')
          }
        }, SCENE_LOAD_TIMEOUT_MS)
        send({ type: 'ping' })
        return () => {
          clearTimers()
          window.removeEventListener('message', onMessage)
        }
      }, [scenePlaying, item && item.id, snap.attempt, store])

      React.useEffect(() => {
        if (!visible || !item) {
          setMonet(null)
          return undefined
        }
        let cancelled = false
        let sequence = 0
        let debounce = 0
        const preview = '/dsh-wallpaper/thumb/' + encodeURIComponent(item.id) + '?v=' + encodeURIComponent(item.preview || '')
        const refresh = async () => {
          const token = ++sequence
          const timeout = new Promise((resolve) => { window.setTimeout(() => resolve(MONET_FALLBACK), 2500) })
          const colors = await Promise.race([
            extractMonetColors(preview).catch(() => MONET_FALLBACK),
            timeout,
          ])
          if (cancelled || token !== sequence) return
          setMonet(buildMonetTheme(colors, readMonetContext()))
        }
        refresh()
        let observer = null
        if (typeof MutationObserver === 'function') {
          observer = new MutationObserver(() => {
            if (debounce) window.clearTimeout(debounce)
            debounce = window.setTimeout(refresh, 80)
          })
          observer.observe(document.body, { attributes: true, attributeFilter: ['data-ds-dark-theme', 'style'] })
        }
        return () => {
          cancelled = true
          if (debounce) window.clearTimeout(debounce)
          if (observer) observer.disconnect()
        }
      }, [visible, item && item.id, item && item.preview, snap.attempt])

      // The stylesheet must be present even while no wallpaper is visible:
      // the settings page uses the same styles before the first wallpaper is chosen.
      const sidebarOpacity = Math.min(100, snap.panelOpacity + Math.round(snap.panelOpacity * 0.2))
      const appearanceCss = `
body.dshwp-wallpaper-on {
  --dsw-alias-bg-base: color-mix(in srgb, var(--dsw-alias-bg-layer-1) ${snap.panelOpacity}%, transparent) !important;
  --dsw-specific-sidebar-fill: color-mix(in srgb, var(--dsw-alias-bg-layer-1) ${sidebarOpacity}%, transparent) !important;
}
`
      const monetCss = visible && monet ? `
body.dshwp-wallpaper-on {
  --dshwp-composer-surface: ${monet.surface};
  --dshwp-composer-border: ${monet.border};
  --dshwp-composer-shadow: ${monet.shadow};
  --dshwp-sidebar-action: ${monet.tokens.sidebarAction};
  --dshwp-sidebar-action-hover: ${monet.tokens.sidebarActionHover};
  --dsw-alias-bg-layer-1: ${monet.tokens.layer1} !important;
  --dsw-alias-bg-layer-2: ${monet.tokens.layer2} !important;
  --dsw-alias-bg-layer-3: ${monet.tokens.layer3} !important;
  --dsw-alias-card-fill: ${monet.tokens.cardFill} !important;
  --dsw-alias-card-fill-hover: ${monet.tokens.cardFillHover} !important;
  --dsw-alias-card-tile-fill: ${monet.tokens.cardTileFill} !important;
  --dsw-alias-button-elevated-fill: ${monet.tokens.buttonElevated} !important;
  --dsw-alias-button-floating-hover: ${monet.tokens.buttonFloatingHover} !important;
  --dsw-specific-input-major: ${monet.tokens.inputMajor} !important;
  --dsw-alias-bg-overlay: ${monet.tokens.overlay} !important;
  --dsw-alias-bg-module-platform: ${monet.tokens.layer1} !important;
}
` : ''
      const styleElement = h('style', { 'data-dsh-wallpaper-style': 'true' }, CSS + appearanceCss + monetCss)
      if (!visible || !item) return ReactDOM.createPortal(styleElement, document.body)
      const previewUrl = '/dsh-wallpaper/thumb/' + encodeURIComponent(item.id) + '?v=' + encodeURIComponent(item.preview || '') + '&a=' + snap.attempt
      let media = null
      if (item.kind === 'video') {
        media = h('video', {
          key: 'video-' + item.id + '-' + snap.attempt,
          ref: videoRef,
          className: 'dshwp-layer__media',
          src: '/dsh-wallpaper/media/' + encodeURIComponent(item.id) + '?v=' + encodeURIComponent(item.file || '') + '&a=' + snap.attempt,
          poster: item.hasPreview ? previewUrl : undefined,
          muted: true,
          loop: true,
          autoPlay: true,
          playsInline: true,
          disablePictureInPicture: true,
          preload: 'auto',
          tabIndex: -1,
          onError: () => store.reportLoadError('video-error'),
        })
      } else if (item.kind === 'scene' && scenePlaying) {
        media = h('iframe', {
          key: 'scene-' + item.id + '-' + snap.attempt,
          ref: frameRef,
          className: 'dshwp-layer__media',
          src: '/dsh-wallpaper/scene.html?id=' + encodeURIComponent(item.id) + '&fps=' + snap.fps + '&a=' + snap.attempt,
          title: '',
          sandbox: 'allow-scripts allow-same-origin',
          tabIndex: -1,
        })
      } else {
        media = h('img', {
          key: 'image-' + item.id + '-' + snap.attempt,
          className: 'dshwp-layer__media',
          src: previewUrl,
          alt: '',
          draggable: false,
          onError: () => store.reportLoadError('preview-error'),
        })
      }
      return ReactDOM.createPortal(
        h(React.Fragment, null,
          styleElement,
          h('div', {
            className: 'dshwp-layer' + (snap.backgroundBlur > 0 ? ' is-blurred' : ''),
            style: { '--dshwp-blur': snap.backgroundBlur + 'px' },
            'aria-hidden': 'true',
            'data-wallpaper-kind': item.kind,
          }, media, h('div', { className: 'dshwp-scrim' }))),
        document.body,
      )
    }

    function SettingsPage({ store, ctx }) {
      const snap = useStore(store)
      const t = useLocale(ctx)
      const [tab, setTab] = React.useState('all')

      React.useEffect(() => { store.scan(false).catch(() => {}) }, [store])

      const items = snap.items
      const counts = {
        all: items.length,
        video: items.filter((item) => item.kind === 'video').length,
        scene: items.filter((item) => item.kind === 'scene').length,
        image: items.filter((item) => item.kind === 'image').length,
      }
      const hasScene = counts.scene > 0
      const filtered = tab === 'all' ? items : items.filter((item) => item.kind === tab)
      const errorCode = snap.scanError && snap.scanError.code
      let status = snap.scanning
        ? t('scanning')
        : errorCode === 'ENGINE_MISSING'
          ? t('statusMissing')
          : errorCode === 'NO_PROJECTS'
            ? t('statusEmpty')
            : errorCode === 'SCAN_FAILED'
              ? t('statusFailed')
              : translate(t, 'statusEngine', { count: items.length })
      if (!snap.scanning && snap.loadError === 'missing' && errorCode !== 'ENGINE_MISSING') {
        status = t('missingProject')
      }
      const statusError = Boolean(
        (snap.scanError && errorCode !== 'NO_PROJECTS') || snap.loadError,
      )
      const tabs = [
        { value: 'all', label: 'filterAll' },
        { value: 'video', label: 'filterVideo' },
        { value: 'scene', label: 'filterScene' },
        { value: 'image', label: 'filterStatic' },
      ]
      const onApply = (projectId) => store.apply(projectId)

      let grid
      if (snap.scanning && items.length === 0) {
        grid = h('div', { className: 'dshwp-grid', 'aria-label': t('scanning') },
          Array.from({ length: 6 }, (_, index) => h('div', { className: 'dshwp-skeleton', key: index })))
      } else if (filtered.length === 0) {
        grid = h('div', { className: 'dshwp-empty' }, t('emptyFiltered'))
      } else {
        grid = h('div', { className: 'dshwp-grid' }, filtered.map((item) => h(WallpaperCard, {
          key: item.id,
          item,
          t,
          active: item.id === snap.projectId && snap.enabled,
          onApply,
        })))
      }

      return h('div', { className: 'dshwp-page' },
        h('div', { className: 'dshwp-heading' },
          h('h2', { className: 'dshwp-title' }, t('title')),
          h('p', { className: 'dshwp-intro' }, t('intro'))),
        h('section', { className: 'dshwp-panel', 'aria-label': t('title') },
          h('div', { className: 'dshwp-status-row' },
            h('p', { className: 'dshwp-status' + (statusError ? ' is-error' : ''), role: 'status' }, status),
            h('div', { className: 'dshwp-status-actions' },
              h('div', { className: 'dshwp-enable' },
                h('span', null, t('enable')),
                h(Switch, {
                  checked: snap.enabled,
                  label: t('enable'),
                  onChange: (value) => store.setEnabled(value),
                })),
              h('button', {
                type: 'button',
                className: 'dshwp-btn' + (snap.scanning ? ' is-busy' : ''),
                disabled: snap.scanning,
                onClick: () => store.scan(true).catch(() => {}),
              }, snap.scanning ? t('scanning') : t('rescan'))))),
        h('section', { className: 'dshwp-panel dshwp-options' + (hasScene ? '' : ' is-disabled') },
          h('div', { className: 'dshwp-option' },
            h('div', { className: 'dshwp-option__text' },
              h('div', { className: 'dshwp-option__label' }, t('sceneLive')),
              h('div', { className: 'dshwp-option__hint' }, hasScene ? t('sceneLiveHint') : t('noScenes'))),
            h(Switch, {
              checked: snap.sceneLive && hasScene,
              label: t('sceneLive'),
              disabled: !hasScene,
              onChange: (value) => store.setSceneLive(value),
            })),
          h('div', { className: 'dshwp-option' },
            h('div', { className: 'dshwp-option__text' },
              h('div', { className: 'dshwp-option__label' }, t('fps'))),
            h('div', { className: 'dshwp-fps', role: 'group', 'aria-label': t('fps') },
              FPS_CHOICES.map((value) => h('button', {
                key: value,
                type: 'button',
                className: 'dshwp-fps__item' + (snap.fps === value ? ' is-active' : ''),
                'aria-pressed': snap.fps === value ? 'true' : 'false',
                disabled: !hasScene,
                onClick: () => store.setFps(value),
              }, String(value)))))),
        h(SceneControls, { store, ctx, snap }),
        h('section', { className: 'dshwp-panel dshwp-options dshwp-appearance', 'aria-label': t('appearanceTitle') },
          h('div', { className: 'dshwp-option__label' }, t('appearanceTitle')),
          h('div', { className: 'dshwp-option dshwp-option--slider' },
            h('div', { className: 'dshwp-option__text' },
              h('div', { className: 'dshwp-option__label' }, t('panelOpacity')),
              h('div', { className: 'dshwp-option__hint' }, t('panelOpacityHint'))),
            h('div', { className: 'dshwp-slider' },
              h('input', {
                type: 'range',
                className: 'dshwp-slider__input',
                min: 0,
                max: 100,
                step: 1,
                value: snap.panelOpacity,
                'aria-label': t('panelOpacity'),
                'aria-valuetext': snap.panelOpacity + '%',
                onChange: (event) => store.setPanelOpacity(event.target.value),
              }),
              h('span', { className: 'dshwp-slider__value', 'aria-hidden': 'true' }, snap.panelOpacity + '%'))),
          h('div', { className: 'dshwp-option dshwp-option--slider' },
            h('div', { className: 'dshwp-option__text' },
              h('div', { className: 'dshwp-option__label' }, t('backgroundBlur')),
              h('div', { className: 'dshwp-option__hint' }, t('backgroundBlurHint'))),
            h('div', { className: 'dshwp-slider' },
              h('input', {
                type: 'range',
                className: 'dshwp-slider__input',
                min: 0,
                max: 32,
                step: 1,
                value: snap.backgroundBlur,
                'aria-label': t('backgroundBlur'),
                'aria-valuetext': snap.backgroundBlur + ' px',
                onChange: (event) => store.setBackgroundBlur(event.target.value),
              }),
              h('span', { className: 'dshwp-slider__value', 'aria-hidden': 'true' }, snap.backgroundBlur + ' px'))),
          h('p', { className: 'dshwp-hint-line' }, t('monetHint'))),
        snap.loadError && snap.loadError !== 'missing'
          ? h('div', { className: 'dshwp-banner is-error', role: 'alert' },
              h('span', null, t('loadFailed')),
              h('button', { type: 'button', className: 'dshwp-btn', onClick: () => store.retry() }, t('retry')))
          : null,
        snap.loadError === 'missing'
          ? h('div', { className: 'dshwp-banner', role: 'alert' }, t('missingProject'))
          : null,
        h('div', { className: 'dshwp-tabs', role: 'tablist', 'aria-label': t('title') },
          tabs.map((entry) => h('button', {
            key: entry.value,
            type: 'button',
            role: 'tab',
            'aria-selected': tab === entry.value ? 'true' : 'false',
            className: 'dshwp-tab' + (tab === entry.value ? ' is-active' : ''),
            onClick: () => setTab(entry.value),
          }, h('span', null, t(entry.label)), h('span', { className: 'dshwp-tab__count' }, String(counts[entry.value]))))),
        grid,
        h('p', { className: 'dshwp-footnote' }, t('footnote')))
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, 'en', EN))
        ctx.effect(() => ctx.locale.register(NS, 'zh', ZH))

        const store = createStore()
        store.hydrate().catch(() => {})
        const translateForSlot = (key) => ctx.locale.bind(NS)(key)

        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay',
          id: 'dsh-wallpaper-backdrop',
          order: -100,
          label: () => 'Wallpaper backdrop',
        }, function WallpaperBackdropEntry() {
          return h(Backdrop, { store })
        }))

        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'wallpaper',
          order: 30,
          label: () => translateForSlot('nav'),
        }, function WallpaperSettingsEntry(props) {
          return h(SettingsPage, { ...props, store, ctx })
        }))

        ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
          name: 'settings.section.icon',
          id: 'wallpaper',
          order: 30,
          label: () => 'wallpaper',
        }, function WallpaperSectionIcon() {
          return h(WallpaperIcon, { size: 16 })
        }))
      },
    }
  },
})
