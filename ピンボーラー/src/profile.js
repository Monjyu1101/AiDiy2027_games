import {validTape} from './sim/replay.js'
import {validBreak} from './sim/resume.js'
import {MODES} from './sim/match.js'

const PREFIX = 'pinballer.1.'
export const DEFAULTS = Object.freeze({
  mode: 'arcade', table: false, follow: true, slow: true, stroke: true, hints: true, radar: true, vibration: true,
  quality: 0, motion: 1, softer: false, dragon: true, master: 70, music: 46, effects: 90, mute: false
})
const ranges = {quality: 3, motion: 2, master: 100, music: 100, effects: 100}
export const modeLabels = {arcade: 'アーケード', time: 'タイムアタック', practice: '練習'}

function validScore(item) {
  if (!item || !Number.isSafeInteger(item.score) || item.score < 0 ||
    !Number.isInteger(item.date) || !(item.date > 0 && item.date < 8e15)) return false
  return ['chain', 'rushes', 'jackpots', 'strikes'].every(k => Number.isSafeInteger(item[k]) && item[k] >= 0)
}

export class Profile {
  constructor(storage) {
    this.saved = true
    try {
      this.storage = storage ?? window.localStorage
    } catch {
      this.saved = false
    }
    this.settings = {...DEFAULTS}
    const data = this.get('settings') || {}
    for (const [key, def] of Object.entries(DEFAULTS)) {
      const v = data[key]
      if (typeof def === 'boolean' && typeof v === 'boolean') this.settings[key] = v
      if (key in ranges && Number.isInteger(v) && v >= 0 && v <= ranges[key]) this.settings[key] = v
      if (key === 'mode' && MODES.includes(v)) this.settings[key] = v
    }
    this.records = {}
    this.slots = {}
    for (const mode of ['arcade', 'time']) {
      const slot = this.get('break.' + mode)
      if (validBreak(slot,mode)) this.slots[mode] = slot
      const rows = this.get('ranks.' + mode)
      this.records[mode] = Array.isArray(rows) ? rows.filter(validScore).sort((a, b) => b.score - a.score).slice(0, 5) : []
    }
  }

  get(key) {
    try { return JSON.parse(this.storage?.getItem(PREFIX + key) || 'null') }
    catch { return null }
  }

  put(key, value) {
    if (!this.storage) return false
    try {
      this.storage.setItem(PREFIX + key, JSON.stringify(value))
      return true
    } catch {
      this.saved = false
      return false
    }
  }

  commit() { return this.put('settings', this.settings) }
  best(mode) { return this.records[mode]?.[0]?.score ?? 0 }

  storeBreak(mode, save) {
    if (!['arcade','time'].includes(mode) || (save !== null && !validBreak(save,mode))) return false
    if (!this.put('break.' + mode,save)) return false
    this.slots[mode] = save
    return true
  }

  tape(mode, best = false) {
    const tape = this.get((best ? 'best.' : 'last.') + mode)
    return validTape(tape) && tape.mode === mode ? tape : null
  }

  result(match, tape) {
    const {mode, score, stats} = match
    if (mode === 'practice' || match.phase !== 'over') return {rank: 0, record: false, replay: false}
    const record = !this.records[mode].length || score > this.best(mode)
    const row = {
      date: Date.now(), score, chain: stats.chain, rushes: stats.rushes,
      jackpots: stats.jackpots, strikes: stats.strikes
    }
    const list = [...this.records[mode], row].sort((a, b) => b.score - a.score).slice(0, 5)
    this.records[mode] = list
    this.put('ranks.' + mode, list)
    const usable = validTape(tape) && tape.score === score && tape.mode === mode
    const replay = this.put('last.' + mode, usable ? tape : null) && usable
    if (record) this.put('best.' + mode, usable ? tape : null)
    return {rank: list.indexOf(row) + 1, record, replay}
  }
}
