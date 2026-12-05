import { createContext, useContext } from 'react'
import { LifeBuoy, Siren, Volume2, VolumeX } from 'lucide-react'
import { Button } from '../../components/ui'
import { useI18n } from '../../i18n'
import { nodeById } from '../../data/hospital'

export const A11yCtx = createContext({ large: false, hc: false, readAloud: false })
export const useA11y = () => useContext(A11yCtx)

/** Scrollable body + pinned footer, used by every patient screen. */
export function Frame({ children, footer, className = '' }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <main className={`scroll-thin min-h-0 flex-1 animate-rise overflow-y-auto px-[18px] pb-3 pt-1 ${className}`}>
        <div className="flex flex-col gap-3.5">{children}</div>
      </main>
      {footer && <footer className="shrink-0 space-y-2 bg-gradient-to-t from-mist via-mist to-mist/0 px-[18px] pb-[18px] pt-3">{footer}</footer>}
    </div>
  )
}

/** Help + Listen + Emergency: always reachable while a journey is in progress. */
export function SafetyBar({ onHelp, onEmergency, onListen, speaking, canListen = true }) {
  const { t } = useI18n()
  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <Button variant="secondary" size="md" icon={LifeBuoy} className="flex-1" onClick={onHelp}>{t('helpBtn')}</Button>
        {canListen && onListen && <Button variant="secondary" size="md" icon={speaking ? VolumeX : Volume2} onClick={onListen} aria-pressed={speaking}>{speaking ? t('stopListen') : t('listen')}</Button>}
      </div>
      <Button variant="danger" size="md" icon={Siren} className="w-full" onClick={onEmergency}>{t('emergency')}</Button>
    </div>
  )
}

export function viaLabel(route, t) {
  return route.viaKeys.length ? route.viaKeys.map((k) => t(k)).join(' + ') : t('a_main')
}

export function stepText(step, t) {
  const place = t(`n_${step.toNode}`)
  if (step.kind === 'lift') return t('stepLift', { lift: t(step.nameKey), floor: t(`floor_${step.floor}`) })
  if (step.past.length) return t('stepWalkPast', { m: step.meters, past: step.past.map((p) => t(`n_${p}`)).join(', '), place })
  if (step.kind === 'exit') return t('stepExit', { m: step.meters, place })
  return t('stepWalk', { m: step.meters, place })
}
export const stepLandmark = (step, t) => t('lookFor', { lm: t(`lm_n_${step.toNode}`) })
export const nodeFloorOf = (id) => nodeById[id].floor
