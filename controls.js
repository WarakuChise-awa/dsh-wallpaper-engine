/**
 * Wallpaper Engine scene user-property helpers.
 *
 * Definitions come from the project's own project.json:
 *   general.properties.<name> = { type, value, min, max, step, ... }
 * Only the five mutable scene property types supported by webwallgl are
 * exposed. Values are normalized here before they are persisted or sent to
 * the renderer. Project files are never written.
 */

const ID_RE = /^[0-9a-f]{8,64}$/i
const MAX_NAME = 120
const MAX_TEXT = 300
const MAX_OPTIONS = 80

const TYPES = new Set(['slider', 'bool', 'combo', 'textinput', 'color'])
const READONLY_TYPES = new Set(['text', 'group', 'file', 'directory', 'scenetexture'])
const GROUP_KEYS = [
  'texturefilter', 'cameraparallax', 'cameraparallaxmouse', 'cameraparallaxstrength',
  'camera', 'mouse', 'audio', 'audiovisualization', 'text', 'music', 'general',
  'effects', 'clock', 'weather',
]

/** Return a safe project id, or an empty string. */
export function cleanProjectId(value) {
  return typeof value === 'string' && ID_RE.test(value) ? value : ''
}

function finiteNumber(value, fallback) {
  const number = Number(value)
  return Number.isFinite(number) ? number : fallback
}

function cleanText(value, max = MAX_TEXT) {
  if (typeof value === 'string') return value.slice(0, max)
  if (typeof value === 'number' || typeof value === 'boolean') return String(value).slice(0, max)
  return ''
}

function normalizeColor(value) {
  if (typeof value === 'string') {
    const text = value.trim()
    if (/^#[0-9a-f]{6}$/i.test(text)) return hexToColorText(text)
    const parts = text.split(/\s+/).map(Number)
    if (parts.length === 3 && parts.every(Number.isFinite)) return parts.join(' ')
    return null
  }
  if (Array.isArray(value) && value.length === 3 && value.every((part) => Number.isFinite(Number(part)))) {
    return value.slice(0, 3).map(Number).join(' ')
  }
  return null
}

/** Convert a Wallpaper Engine "r g b" colour to #rrggbb for an HTML colour input. */
export function colorToHex(value) {
  const normalized = normalizeColor(value)
  if (!normalized) return '#ffffff'
  return '#' + normalized.split(/\s+/).map((part) => {
    const n = Math.max(0, Math.min(255, Math.round(Number(part) * 255)))
    return n.toString(16).padStart(2, '0')
  }).join('')
}

export function hexToColorText(hex) {
  const text = String(hex || '').trim()
  if (!/^#[0-9a-f]{6}$/i.test(text)) return null
  const parts = [1, 3, 5].map((index) => parseInt(text.slice(index, index + 2), 16) / 255)
  return parts.map((n) => String(Math.round(n * 1000) / 1000)).join(' ')
}

function comboOptions(raw) {
  if (Array.isArray(raw)) {
    return raw.map((entry) => {
      if (entry && typeof entry === 'object' && 'value' in entry) {
        return { value: entry.value, label: cleanText(entry.label ?? entry.value, MAX_TEXT) }
      }
      return { value: entry, label: cleanText(entry, MAX_TEXT) }
    }).filter((entry) => entry.label !== '' || entry.value !== undefined).slice(0, MAX_OPTIONS)
  }
  if (raw && typeof raw === 'object') {
    return Object.entries(raw).slice(0, MAX_OPTIONS).map(([key, value]) => ({
      value: value && typeof value === 'object' && 'value' in value ? value.value : key,
      label: cleanText(value && typeof value === 'object' && 'label' in value ? value.label : value, MAX_TEXT),
    }))
  }
  return []
}

/**
 * Normalize a Wallpaper Engine property declaration. Returns null for groups,
 * static help text, unknown types and declarations without a default value.
 */
export function normalizePropertyDefinition(name, raw) {
  if (typeof name !== 'string' || !name || name.length > MAX_NAME) return null
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null
  const type = typeof raw.type === 'string' ? raw.type.toLowerCase() : ''
  if (READONLY_TYPES.has(type)) return null
  if (!TYPES.has(type) || !('value' in raw)) return null
  if (name === 'schemecolor' || name.toLowerCase() === 'schemecolor') return null
  const text = cleanPropertyLabel(raw.text ?? name, name)
  const base = { name, text, type }
  const min = finiteNumber(raw.min, undefined)
  const max = finiteNumber(raw.max, undefined)
  const step = finiteNumber(raw.step, undefined)
  const precision = finiteNumber(raw.precision, undefined)
  const condition = typeof raw.condition === 'string' ? cleanText(raw.condition, 240) : ''
  if (condition) base.condition = condition
  if (raw.fraction === true) base.fraction = true
  if (Number.isFinite(finiteNumber(raw.order, NaN))) base.order = finiteNumber(raw.order, 0)
  if (Number.isFinite(finiteNumber(raw.index, NaN))) base.index = finiteNumber(raw.index, 0)
  base.group = guessGroup(name, text)

  if (type === 'bool') {
    let value = raw.value
    if (typeof value === 'string') value = value === 'true' || value === '1'
    if (typeof value !== 'boolean') value = Boolean(value)
    return { ...base, default: value }
  }
  if (type === 'slider') {
    const fallback = finiteNumber(raw.value, min ?? 0)
    const lo = Number.isFinite(min) ? min : Math.min(fallback, max ?? fallback)
    const hi = Number.isFinite(max) ? max : Math.max(fallback, lo)
    return {
      ...base,
      default: Math.max(lo, Math.min(hi, fallback)),
      min: lo,
      max: hi,
      step: Number.isFinite(step) && step > 0 ? step : 1,
      precision: Number.isFinite(precision) ? Math.max(0, Math.min(6, Math.round(precision))) : undefined,
    }
  }
  if (type === 'combo') {
    const options = comboOptions(raw.options)
    if (!options.length) return null
    return { ...base, default: raw.value, options }
  }
  if (type === 'textinput') {
    return { ...base, default: cleanText(raw.value, MAX_TEXT) }
  }
  if (type === 'color') {
    const value = normalizeColor(raw.value) || normalizeColor('1 1 1')
    return { ...base, default: value }
  }
  return null
}

function guessGroup(name, text) {
  const haystack = String(name + ' ' + text).toLowerCase()
  for (const group of ['camera', 'audio', 'text', 'mouse', 'music']) {
    if (GROUP_KEYS.includes(group) && haystack.includes(group)) return group
  }
  if (/camera|parallax|zoom|\blook\b|\blens\b/.test(haystack)) return 'camera'
  if (/audio|sound|music|spectrum|visuali[sz]|ring|barcode/.test(haystack)) return 'audio'
  if (/text|logo|clock|日期|文字/.test(haystack)) return 'text'
  if (/mouse|cursor/.test(haystack)) return 'mouse'
  return 'general'
}

/** Wallpaper Engine authoring labels are small HTML snippets. Never feed raw
 * markup or technical property ids to React as visible UI text. */
export function cleanPropertyLabel(value, fallback = '') {
  const raw = typeof value === 'string' ? value : cleanText(value, MAX_TEXT)
  const text = raw
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim()
  return cleanText(text, MAX_TEXT) || cleanText(fallback, MAX_TEXT)
}

export function isReadOnlyProperty(name, raw) {
  const type = raw && typeof raw.type === 'string' ? raw.type.toLowerCase() : ''
  return READONLY_TYPES.has(type)
    || name.toLowerCase() === 'schemecolor'
    || /^(?:ui_[a-z0-9_]+|newproperty\d+)$/i.test(name) && type === ''
    || (!type && typeof raw?.value === 'string' && /<[^>]+>/.test(raw.value))
}

/** Extract mutable declarations from a project.json object. */
export function extractSceneProperties(project) {
  const raw = project && typeof project === 'object' && project.general && typeof project.general === 'object'
    ? project.general.properties
    : null
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return []
  const definitions = []
  for (const [name, value] of Object.entries(raw)) {
    if (isReadOnlyProperty(name, value)) continue
    const definition = normalizePropertyDefinition(name, value)
    if (definition) definitions.push(definition)
  }
  definitions.sort((a, b) => (a.order ?? a.index ?? 0) - (b.order ?? b.index ?? 0) || a.name.localeCompare(b.name))
  return definitions
}

/** Convert a user value for a declared property; invalid values fall back to the default. */
export function normalizePropertyValue(definition, raw) {
  if (!definition) return undefined
  if (definition.type === 'bool') {
    if (typeof raw === 'boolean') return raw
    if (raw === 'true' || raw === '1' || raw === 1) return true
    if (raw === 'false' || raw === '0' || raw === 0) return false
    return definition.default
  }
  if (definition.type === 'slider') {
    const value = Number(raw)
    if (!Number.isFinite(value)) return definition.default
    return Math.max(definition.min, Math.min(definition.max, value))
  }
  if (definition.type === 'combo') {
    const value = raw
    const allowed = definition.options.some((option) => String(option.value) === String(value))
    if (allowed) {
      const numeric = definition.options.every((option) => /^-?\d+$/.test(String(option.value)))
      return numeric ? Number(value) : value
    }
    return definition.default
  }
  if (definition.type === 'textinput') return cleanText(raw, MAX_TEXT)
  if (definition.type === 'color') return normalizeColor(raw) || definition.default
  return undefined
}

/** Normalize and validate a user's stored values against a scene's declarations. */
export function normalizePropertyValues(definitions, raw) {
  const out = {}
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out
  const byName = new Map((definitions || []).map((definition) => [definition.name, definition]))
  for (const [name, value] of Object.entries(raw)) {
    const definition = byName.get(name)
    if (!definition) continue
    const normalized = normalizePropertyValue(definition, value)
    if (normalized !== undefined) out[name] = normalized
  }
  return out
}

/** Values that differ from the scene's author defaults. */
export function changedPropertyValues(definitions, values) {
  const out = {}
  for (const definition of definitions || []) {
    if (!values || !Object.prototype.hasOwnProperty.call(values, definition.name)) continue
    const value = normalizePropertyValue(definition, values[definition.name])
    if (value === undefined || value === definition.default) continue
    if (Array.isArray(value) || typeof value === 'object') {
      if (JSON.stringify(value) !== JSON.stringify(definition.default)) out[definition.name] = value
    } else if (String(value) !== String(definition.default)) {
      out[definition.name] = value
    }
  }
  return out
}

/** Conditions such as `color_mode.value == 2 && glow.value == true`. */
export function propertyVisible(definition, values) {
  const expression = definition && definition.condition
  if (!expression) return true
  try {
    const seen = new Set()
    const tokens = String(expression)
      .replace(/&&/g, ' && ').replace(/\|\|/g, ' || ')
      .replace(/!==/g, ' !== ').replace(/==/g, ' == ')
      .replace(/[()!]/g, (part) => ` ${part} `)
      .split(/\s+/)
    const parts = []
    for (const token of tokens) {
      if (!token) continue
      if (['&&', '||', '==', '!=', '!==', '!', '(', ')'].includes(token)) { parts.push(token); continue }
      if (token === 'true' || token === 'false') { parts.push(token); continue }
      if (/^-?\d+(?:\.\d+)?$/.test(token)) { parts.push(token); continue }
      const match = /^([\w-]+)\.value(?:\.(.*))?$/.exec(token)
      if (!match || seen.size > 24) return true
      seen.add(token)
      const value = values && Object.prototype.hasOwnProperty.call(values, match[1]) ? values[match[1]] : undefined
      if (value === undefined) return true
      if (match[2] !== undefined) {
        parts.push(JSON.stringify(String(value[match[2]])))
      } else if (typeof value === 'boolean') {
        parts.push(value ? 'true' : 'false')
      } else if (typeof value === 'number') {
        parts.push(String(value))
      } else {
        const asNumber = Number(value)
        parts.push(String(value).trim() !== '' && Number.isFinite(asNumber) && /^-?\d+(?:\.\d+)?$/.test(String(value).trim())
          ? String(asNumber)
          : JSON.stringify(String(value)))
      }
    }
    const js = parts.join(' ')
    if (!js || js.length > 600) return true
    // Only generated tokens can reach this evaluator: values are typed above
    // and free text was rejected before serialization.
    return Function('return (' + js + ')')() !== true ? false : true
  } catch {
    return true
  }
}

/** Build the wire payload understood by webwallgl's mergeUserPropertyValues. */
export function wirePropertyDeclarations(definitions) {
  const out = {}
  for (const definition of definitions || []) {
    const entry = {
      type: definition.type,
      value: definition.default,
    }
    for (const key of ['text', 'min', 'max', 'step', 'precision', 'fraction', 'options', 'order', 'condition']) {
      if (definition[key] !== undefined) entry[key] = definition[key]
    }
    out[definition.name] = entry
  }
  return out
}
