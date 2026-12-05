import { useEffect, useState } from 'react'
import { MapPin, Flag } from 'lucide-react'
import { NODES, EDGES, ROOMS, LIFT_BOXES, FLOORS, nodeById, edgeById, assetByEdge } from '../data/hospital'
import { useI18n } from '../i18n'
import { cx } from './ui'

const wrapLabel = (txt, w) => {
  const max = Math.max(6, Math.floor(w / 4.6))
  if (txt.length <= max) return [txt]
  const words = txt.split(' '); const lines = ['']
  for (const wd of words) { const cur = lines[lines.length - 1]; if ((cur + ' ' + wd).trim().length <= max || !cur) lines[lines.length - 1] = (cur + ' ' + wd).trim(); else lines.push(wd) }
  return lines.slice(0, 3)
}
const edgePts = (e) => e.path || [[nodeById[e.a].x, nodeById[e.a].y], [nodeById[e.b].x, nodeById[e.b].y]]
const ptsStr = (pts) => pts.map((p) => p.join(',')).join(' ')
const MARKER = { teal: '#0F766E', navy: '#17315C', alert: '#C4572B', amber: '#B7791F', ok: '#1E8E5A', muted: '#8FA6C8' }

/**
 * Interactive floor map. route: {nodes, edgeIds}; progress: {done:Set, current:Set} of edge ids.
 * Blocked lifts/corridors come from live `conditions` and are always drawn, so the visitor sees why a route changed.
 * Optional (staff dashboard): `markers` = [{key, node, tone, pulse, selected}] draws other visitors; `onMarker(key)` handles clicks.
 */
export default function FloorMap({ route, progress, conditions = {}, you, dest, focusFloor, className, compact, variant = 'route', showTabs = true, markers, onMarker, tabHint = true, legendExtra }) {
  const { t } = useI18n()
  const [floor, setFloor] = useState(focusFloor ?? 0)
  const [picked, setPicked] = useState(null)
  useEffect(() => { if (focusFloor !== undefined) setFloor(focusFloor) }, [focusFloor])
  const stat = (edgeId) => { const a = assetByEdge[edgeId]; return a ? conditions[a.id]?.status ?? 'open' : 'open' }
  const routeEdges = new Set(route?.edgeIds || [])
  const floorOf = (e) => nodeById[e.a].floor === nodeById[e.b].floor ? nodeById[e.a].floor : null
  const routeColor = variant === 'alert' ? '#C4572B' : '#0F766E'
  const onFloorEdges = EDGES.filter((e) => e.approved && floorOf(e) === floor)
  const floorsWithRoute = new Set()
  route?.nodes.forEach((n) => floorsWithRoute.add(nodeById[n].floor))
  const youFloor = you ? nodeById[you].floor : null
  const markerCount = (f) => (markers || []).filter((m) => nodeById[m.node].floor === f).length

  const info = picked && nodeById[picked]
  const infoAsset = info && (picked === 'g_l1' || picked === 'f_l1' ? 'lift1' : picked === 'g_l2' || picked === 'f_l2' ? 'lift2' : null)
  const infoStatus = infoAsset ? conditions[infoAsset]?.status : null

  // group markers per node so several visitors at one checkpoint sit side by side
  const groups = {}
  ;(markers || []).forEach((m) => { if (nodeById[m.node].floor === floor) (groups[m.node] ||= []).push(m) })

  return (
    <div className={cx('overflow-hidden rounded-3xl border border-line bg-white card-b', className)}>
      {showTabs && (
        <div role="tablist" aria-label={t('mapT')} className="flex items-center gap-1.5 border-b border-line px-2.5 py-2">
          {FLOORS.map((f) => (
            <button key={f} role="tab" aria-selected={floor === f} onClick={() => { setFloor(f); setPicked(null) }}
              className={cx('relative min-h-[36px] rounded-xl px-3 text-[13px] font-bold transition-colors', floor === f ? 'bg-navy-800 text-white' : 'text-muted hover:bg-mist')}>
              {t(`floor_${f}s`)}
              {(floorsWithRoute.has(f) || youFloor === f || markerCount(f) > 0) && <span className={cx('absolute right-1 top-1 h-2 w-2 rounded-full', floor === f ? 'bg-teal-200' : 'bg-teal-600')} aria-hidden />}
            </button>
          ))}
          {tabHint && <span className="ml-auto pr-1 text-[11.5px] font-medium text-muted">{t('tapHint')}</span>}
        </div>
      )}
      <svg viewBox="0 0 340 150" className="block w-full" role="img" aria-label={`${t('mapT')}, ${t(`floor_${floor}`)}`} style={{ fontFamily: 'Inter, Noto Sans Devanagari, sans-serif' }}>
        <rect x="2" y="2" width="336" height="146" rx="14" fill="#F7FBFA" />
        <rect x="14" y="62" width="312" height="26" rx="7" fill="#D5E4E0" />
        {floor === 1 && <polyline points="160,75 160,102 306,102 306,75" fill="none" stroke="#D5E4E0" strokeWidth="12" strokeLinejoin="round" strokeLinecap="round" />}
        {/* rooms */}
        {ROOMS[floor].map((r, i) => {
          const isDest = r.node && r.node === dest
          const isYou = r.node && r.node === you
          const lines = wrapLabel(t(r.label), r.w - 6)
          const fill = isDest ? '#CBEBE5' : r.tone === 'alert' ? '#FDEDE5' : r.muted ? '#EDF3F2' : '#E2EDEB'
          const stroke = isDest ? '#0F766E' : isYou ? '#41608F' : r.tone === 'alert' ? '#E0A98F' : '#AEC6C1'
          const clickable = !!r.node
          return (
            <g key={i} role={clickable ? 'button' : undefined} tabIndex={clickable ? 0 : undefined} aria-label={clickable ? t(r.label) : undefined}
              onClick={clickable ? () => setPicked(r.node) : undefined} onKeyDown={clickable ? (e) => (e.key === 'Enter' || e.key === ' ') && setPicked(r.node) : undefined} className={clickable ? 'cursor-pointer' : undefined}>
              <rect x={r.x} y={r.y} width={r.w} height={r.h} rx="8" fill={fill} stroke={stroke} strokeWidth={isDest ? 1.8 : 1} />
              <text x={r.x + r.w / 2} y={r.y + r.h / 2 - ((lines.length - 1) * 5) + 3} textAnchor="middle" fontSize="9" fontWeight={isDest ? 800 : 700} fill={isDest ? '#08302B' : r.muted ? '#5E747B' : '#21404D'}>
                {lines.map((l, j) => <tspan key={j} x={r.x + r.w / 2} dy={j ? 10 : 0}>{l}</tspan>)}
              </text>
            </g>
          )
        })}
        {/* closed corridors */}
        {onFloorEdges.filter((e) => e.kind === 'corridor' && stat(e.id) !== 'open').map((e) => {
          const pts = edgePts(e)
          const mx = pts.length === 2 ? (pts[0][0] + pts[1][0]) / 2 : (pts[1][0] + pts[2][0]) / 2, my = pts.length === 2 ? (pts[0][1] + pts[1][1]) / 2 : pts[1][1]
          return (
            <g key={e.id}>
              <polyline points={ptsStr(pts)} fill="none" stroke="#C4572B" strokeWidth="5" strokeDasharray="5 5" strokeLinecap="round" opacity=".55" />
              <circle cx={mx} cy={my} r="8.5" fill="#C4572B" stroke="#fff" strokeWidth="2" /><path d={`M${mx - 3.3} ${my - 3.3}l6.6 6.6m0-6.6l-6.6 6.6`} stroke="#fff" strokeWidth="1.9" strokeLinecap="round" />
            </g>
          )
        })}
        {/* route */}
        {onFloorEdges.filter((e) => routeEdges.has(e.id)).map((e) => {
          const st = progress?.done?.has(e.id) ? 'done' : progress?.current?.has(e.id) ? 'current' : 'todo'
          const pts = ptsStr(edgePts(e))
          const col = st === 'done' ? '#B9D9D4' : routeColor
          return (
            <g key={e.id}>
              <polyline points={pts} fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
              <polyline points={pts} fill="none" stroke={col} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={st === 'current' ? '7 6' : undefined} className={st === 'current' ? 'animate-dash' : undefined} />
            </g>
          )
        })}
        {/* lifts */}
        {LIFT_BOXES.map((l) => {
          const s = conditions[l.asset]?.status ?? 'open'; const bad = s !== 'open'
          const edge = edgeById[l.asset]; const inRoute = routeEdges.has(edge.id)
          return (
            <g key={l.asset}>
              <line x1={l.x + 12} y1="56" x2={l.x + 12} y2="75" stroke={inRoute ? routeColor : '#B9C9C6'} strokeWidth={inRoute ? 4 : 2} strokeDasharray={inRoute ? undefined : '3 3'} />
              <rect x={l.x} y="30" width="24" height="26" rx="6" fill={bad ? '#FBE6DC' : '#E1ECF8'} stroke={bad ? '#C4572B' : inRoute ? routeColor : '#2F6FB5'} strokeWidth={inRoute ? 2.2 : 1.5} />
              <text x={l.x + 12} y="47" textAnchor="middle" fontSize="9.5" fontWeight="800" fill={bad ? '#9C3F1C' : '#1F4F86'}>{l.short}</text>
              {bad && <><circle cx={l.x + 24} cy="30" r="8" fill="#C4572B" stroke="#fff" strokeWidth="2" /><path d={`M${l.x + 20.7} 26.7l6.6 6.6m0-6.6l-6.6 6.6`} stroke="#fff" strokeWidth="1.9" strokeLinecap="round" /></>}
            </g>
          )
        })}
        {/* nodes */}
        {NODES.filter((n) => n.floor === floor).map((n) => {
          const on = route?.nodes.includes(n.id)
          return <circle key={n.id} cx={n.x} cy={n.y} r={on ? 4 : 3} fill="#fff" stroke={on ? routeColor : '#5F7BA5'} strokeWidth="2" onClick={() => setPicked(n.id)} className="cursor-pointer" />
        })}
        {/* other visitors (staff dashboard) */}
        {Object.entries(groups).flatMap(([nodeId, list]) => list.map((m, i) => {
          const n = nodeById[nodeId]; const dx = (i - (list.length - 1) / 2) * 11; const col = MARKER[m.tone] ?? MARKER.teal
          return (
            <g key={m.key} role={onMarker ? 'button' : undefined} tabIndex={onMarker ? 0 : undefined} aria-label={m.label ?? m.key} className={onMarker ? 'cursor-pointer' : undefined}
              onClick={onMarker ? (e) => { e.stopPropagation(); onMarker(m.key) } : undefined} onKeyDown={onMarker ? (e) => (e.key === 'Enter' || e.key === ' ') && onMarker(m.key) : undefined}>
              {m.pulse && <circle cx={n.x + dx} cy={n.y} r="8" fill={col} opacity=".3" className="animate-pulseRing" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />}
              {m.selected && <circle cx={n.x + dx} cy={n.y} r="9" fill="none" stroke="#0B1D3A" strokeWidth="1.6" strokeDasharray="2.5 2" />}
              <circle cx={n.x + dx} cy={n.y} r="5.6" fill={col} stroke="#fff" strokeWidth="2" />
              <circle cx={n.x + dx} cy={n.y} r="14" fill="transparent" />
            </g>
          )
        }))}
        {/* destination + you */}
        {dest && nodeById[dest].floor === floor && (() => { const n = nodeById[dest]; return (
          <g><circle cx={n.x} cy={n.y} r="10" fill="#0B1D3A" stroke="#fff" strokeWidth="2.5" /><path d={`M${n.x - 2.6} ${n.y + 4.5}v-9l6.4 2.6-6.4 2.7`} fill="#fff" stroke="#fff" strokeWidth="1" strokeLinejoin="round" /></g>
        ) })()}
        {you && nodeById[you].floor === floor && (() => { const n = nodeById[you]; return (
          <g>
            <circle cx={n.x} cy={n.y} r="9" fill={routeColor} opacity=".25" className="animate-pulseRing" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
            <circle cx={n.x} cy={n.y} r="6.5" fill={routeColor} stroke="#fff" strokeWidth="3" />
            <rect x={n.x - 17} y={n.y - 30} width="34" height="16" rx="8" fill="#0B1D3A" /><text x={n.x} y={n.y - 18.6} textAnchor="middle" fontSize="8.6" fontWeight="700" fill="#fff">{t('legYou')}</text>
          </g>
        ) })()}
      </svg>
      {!compact && (
        <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1 border-t border-line px-3 py-2 text-[11.5px] font-semibold text-muted">
          <span className="flex items-center gap-1.5"><i className="h-1 w-4 rounded" style={{ background: routeColor }} />{t('legRoute')}</span>
          <span className="flex items-center gap-1.5"><i className="h-1 w-4 rounded bg-terra-500/60" />{t('legBlocked')}</span>
          <span className="flex items-center gap-1.5"><MapPin size={12} />{t('legYou')}</span>
          <span className="flex items-center gap-1.5"><Flag size={12} />{t('legDest')}</span>
          {legendExtra}
        </div>
      )}
      {info && (
        <div className="animate-rise border-t border-line bg-teal-50/60 px-3.5 py-2.5 text-[13px]" role="status">
          <div className="flex items-center gap-2 font-bold text-navy-800">{t(`n_${info.id}`)} <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-muted">{t(`floor_${info.floor}`)}</span>
            {infoStatus && <span className={cx('ml-auto rounded-full px-2 py-0.5 text-[11px] font-bold', infoStatus === 'open' ? 'bg-okay-100 text-okay-700' : 'bg-terra-100 text-terra-700')}>{infoStatus === 'open' ? t('st_open') : infoStatus === 'out' ? t('st_out') : infoStatus === 'restricted' ? t('st_restricted') : t('st_closed')}</span>}</div>
          <div className="mt-0.5 text-muted">{t('lookFor', { lm: t(`lm_n_${info.id}`) })}</div>
        </div>
      )}
    </div>
  )
}
