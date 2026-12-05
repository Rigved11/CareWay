import { createContext, useContext, useEffect, useMemo, useState, useCallback } from 'react'
import { useStore } from '../hooks/useStore'
import S, { LANGS } from './strings'

const IDX = { en: 0, hi: 1, mr: 2 }
export function translate(lang, key, params) {
  const row = S[key]
  if (!row) return key
  let s = row[IDX[lang]] ?? row[0]
  if (params) for (const k in params) s = s.replaceAll(`{${k}}`, params[k])
  return s
}
const Ctx = createContext({ lang: 'en', setLang: () => {}, t: (k) => k, langs: LANGS })
export function LanguageProvider({ children, initial = 'en' }) {
  const [lang, setLang] = useState(initial)
  const { config } = useStore()
  const on = config.languages.enabled
  const langs = useMemo(() => { const l = LANGS.filter((x) => on[x.code]); return l.length ? l : LANGS.slice(0, 1) }, [on])
  // Administrators can switch languages off; a visitor on a disabled language moves to the hospital default.
  useEffect(() => { if (!langs.some((x) => x.code === lang)) setLang(langs.some((x) => x.code === config.languages.default) ? config.languages.default : langs[0].code) }, [langs, lang, config.languages.default])
  const t = useCallback((k, p) => translate(lang, k, p), [lang])
  const value = useMemo(() => ({ lang, setLang, t, langs, speech: (LANGS.find((l) => l.code === lang) ?? LANGS[0]).speech }), [lang, t, langs])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
export const useI18n = () => useContext(Ctx)
