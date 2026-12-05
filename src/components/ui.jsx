import { useEffect, useRef } from 'react'
import { Check, X, Loader, CircleCheck, Languages } from 'lucide-react'
import { useI18n } from '../i18n'

export const cx = (...a) => a.filter(Boolean).join(' ')

/* ---------- Button ---------- */
const BTN = {
  primary: 'bg-teal-700 text-white shadow-cta hover:bg-teal-800 active:scale-[.985]',
  secondary: 'bg-white text-teal-800 border-[1.5px] border-teal-200 hover:bg-teal-50 card-b',
  danger: 'bg-terra-500 text-white hover:bg-terra-600 shadow-[0_10px_20px_-10px_rgba(196,87,43,.75)]',
  ghost: 'bg-transparent text-teal-800 hover:bg-teal-50',
  navy: 'bg-navy-800 text-white hover:bg-navy-900',
}
export function Button({ variant = 'primary', size = 'lg', icon: I, iconRight: IR, children, className, disabled, ...p }) {
  return (
    <button
      disabled={disabled}
      className={cx(
        'inline-flex items-center justify-center gap-2.5 rounded-2xl font-bold transition duration-150 select-none',
        size === 'lg' ? 'min-h-[54px] px-5 text-[16.5px]' : size === 'md' ? 'min-h-[46px] px-4 text-[15px]' : 'min-h-[40px] px-3.5 text-[14px] rounded-xl',
        BTN[variant], disabled && 'opacity-45 pointer-events-none saturate-50', className)}
      {...p}
    >
      {I && <I size={size === 'lg' ? 20 : 18} strokeWidth={2.3} aria-hidden />}
      {children}
      {IR && <IR size={20} strokeWidth={2.3} aria-hidden />}
    </button>
  )
}

/* ---------- Chip / Badge ---------- */
const CHIP = { ok: 'bg-okay-100 text-okay-700', teal: 'bg-teal-100 text-teal-800', alert: 'bg-terra-100 text-terra-700', amber: 'bg-amberx-100 text-amberx-700', navy: 'bg-navy-100 text-navy-800', neutral: 'bg-[#EAF0EF] text-muted' }
export function Chip({ tone = 'teal', icon: I, children, className }) {
  return <span className={cx('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-semibold leading-tight', CHIP[tone], className)}>{I && <I size={14} strokeWidth={2.4} aria-hidden />}{children}</span>
}

export const Card = ({ className, children, ...p }) => <div className={cx('rounded-3xl border border-line bg-white p-4 shadow-card card-b', className)} {...p}>{children}</div>

export function Banner({ tone = 'ok', icon: I, children, className, role }) {
  const T = { ok: 'bg-okay-100 text-okay-700', alert: 'bg-terra-500 text-white', amber: 'bg-amberx-100 text-amberx-700', teal: 'bg-teal-50 text-teal-800', navy: 'bg-navy-800 text-white' }
  return <div role={role} className={cx('flex items-start gap-3 rounded-2xl px-4 py-3 text-[14px] font-semibold leading-snug', T[tone], className)}>{I && <I size={20} className="mt-px shrink-0" aria-hidden />}<div className="min-w-0">{children}</div></div>
}

export function IconBox({ icon: I, tone = 'teal', size = 40, selected }) {
  const T = selected ? 'bg-teal-700 text-white' : tone === 'blue' ? 'bg-navy-50 text-navy-700' : tone === 'alert' ? 'bg-terra-100 text-terra-500' : 'bg-teal-50 text-teal-700'
  return <span style={{ width: size, height: size }} className={cx('grid shrink-0 place-items-center rounded-xl transition-colors', T)}><I size={size * 0.5} strokeWidth={2.2} aria-hidden /></span>
}

export const ProgressBar = ({ value, label }) => (
  <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value)} aria-label={label} className="h-2 overflow-hidden rounded-full bg-teal-100">
    <div className="h-full rounded-full bg-teal-600 transition-[width] duration-500" style={{ width: `${value}%` }} />
  </div>
)

export const Spinner = ({ size = 20, className }) => <Loader size={size} className={cx('animate-spin', className)} aria-hidden />

/* ---------- selectable option (chip-like toggle) ---------- */
export function Option({ selected, onClick, icon: I, children, disabled, hint, role = 'checkbox' }) {
  return (
    <button type="button" role={role} aria-checked={selected} disabled={disabled} onClick={onClick}
      className={cx('flex min-h-[48px] items-center gap-2 rounded-2xl border-[1.5px] px-3.5 py-2 text-left text-[14px] font-semibold transition card-b',
        selected ? 'border-teal-700 bg-teal-50 text-teal-800 shadow-[0_0_0_3px_rgba(15,118,110,.12)]' : 'border-line bg-white hover:border-teal-200', disabled && 'cursor-default')}>
      {I && <I size={18} aria-hidden />}
      <span className="flex flex-col leading-tight">{children}{hint && <span className="text-[11px] font-medium text-muted">{hint}</span>}</span>
      {selected && <Check size={16} className="ml-auto" strokeWidth={3} aria-hidden />}
    </button>
  )
}

/* ---------- language switcher (segmented) ---------- */
export function LangSwitcher({ className }) {
  const { lang, setLang, langs } = useI18n()
  return (
    <div role="radiogroup" aria-label="Language" className={cx('flex gap-0.5 rounded-full border border-line bg-white p-[3px]', className)}>
      {langs.map((l) => (
        <button key={l.code} role="radio" aria-checked={lang === l.code} aria-label={l.native} onClick={() => setLang(l.code)}
          className={cx('min-h-[32px] min-w-[38px] rounded-full px-2.5 text-[12.5px] font-bold transition-colors', lang === l.code ? 'bg-teal-700 text-white' : 'text-muted hover:text-teal-800')}>{l.short}</button>
      ))}
    </div>
  )
}

/* ---------- bottom sheet (rendered inside the phone container) ---------- */
export function Sheet({ open, onClose, title, children, tone }) {
  const ref = useRef(null)
  const { t } = useI18n()
  useEffect(() => {
    if (!open) return
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    ref.current?.focus()
    return () => window.removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="absolute inset-0 z-50 flex flex-col justify-end">
      <button aria-label={t('close')} className="absolute inset-0 animate-fade bg-navy-900/45" onClick={onClose} tabIndex={-1} />
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="relative max-h-[88%] animate-sheetUp overflow-y-auto rounded-t-[28px] bg-white px-5 pb-6 pt-3 shadow-2xl outline-none">
        <div className="mx-auto mb-3 h-1.5 w-11 rounded-full bg-line" />
        <div className="mb-3 flex items-center gap-2">
          <h2 className={cx('flex-1 text-[19px] font-bold tracking-tight', tone === 'alert' ? 'text-terra-700' : 'text-navy-800')}>{title}</h2>
          <button onClick={onClose} aria-label={t('close')} className="grid h-10 w-10 place-items-center rounded-full bg-mist"><X size={20} /></button>
        </div>
        {children}
      </div>
    </div>
  )
}

/* ---------- agent timeline row ---------- */
export function AgentLine({ state, children }) {
  return (
    <div className="flex items-start gap-3 text-[14px] font-semibold leading-snug" role="status">
      {state === 'done' ? <CircleCheck size={22} className="shrink-0 text-okay-500" aria-hidden /> : state === 'run' ? <Spinner size={22} className="shrink-0 text-terra-500" /> : state === 'fail' ? <X size={22} className="shrink-0 text-terra-500" aria-hidden /> : <span className="m-[1px] h-5 w-5 shrink-0 rounded-full border-2 border-line" aria-hidden />}
      <span className={state === 'wait' ? 'text-muted' : ''}>{children}</span>
    </div>
  )
}

export const SectionLabel = ({ icon: I = Languages, children }) => <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[.08em] text-muted">{I && <I size={15} aria-hidden />}{children}</div>
