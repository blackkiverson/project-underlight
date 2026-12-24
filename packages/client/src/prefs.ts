// Choices that belong to this device, not to a character.
const KEY = 'underlight.prefs.v1'
export const prefs = { shake: true, numbers: true, names: 0, ...(() => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as object } catch { return {} } })() }
export const keepPrefs = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { /* kept until the tab closes */ } }
