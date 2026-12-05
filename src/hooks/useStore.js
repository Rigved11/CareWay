import { useSyncExternalStore, useEffect, useRef, useState, useCallback } from 'react'
import { store } from '../services/backend'

export const useStore = () => useSyncExternalStore(store.subscribe, store.getState)

/** Re-renders every `ms` so "checked N s ago" stays honest. */
export function useTick(ms = 1000) {
  const [, set] = useState(0)
  useEffect(() => { const i = setInterval(() => set((n) => n + 1), ms); return () => clearInterval(i) }, [ms])
}

/** Optional read-aloud via the browser's speech synthesis (en-IN / hi-IN / mr-IN where installed). */
export function useSpeech(lang) {
  const [speaking, setSpeaking] = useState(false)
  const ok = typeof window !== 'undefined' && 'speechSynthesis' in window
  const speak = useCallback((text) => {
    if (!ok) return
    try {
      window.speechSynthesis.cancel()
      const u = new SpeechSynthesisUtterance(text)
      u.lang = lang; u.rate = 0.92
      u.onend = () => setSpeaking(false); u.onerror = () => setSpeaking(false)
      setSpeaking(true); window.speechSynthesis.speak(u)
    } catch { setSpeaking(false) }
  }, [lang, ok])
  const stop = useCallback(() => { try { window.speechSynthesis.cancel() } catch {} setSpeaking(false) }, [])
  useEffect(() => stop, [stop])
  return { speak, stop, speaking, supported: ok }
}

/** Optional voice input where SpeechRecognition exists. */
export function useListen(lang, onText) {
  const [listening, setListening] = useState(false)
  const rec = useRef(null)
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition)
  const start = useCallback(() => {
    if (!SR) return
    try {
      const r = new SR(); r.lang = lang; r.interimResults = false
      r.onresult = (e) => onText(e.results[0][0].transcript)
      r.onend = () => setListening(false); r.onerror = () => setListening(false)
      rec.current = r; setListening(true); r.start()
    } catch { setListening(false) }
  }, [SR, lang, onText])
  return { start, listening, supported: !!SR }
}
