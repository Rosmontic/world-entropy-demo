import { useEffect, useRef, useState } from 'react'
import { DIMENSIONS, definition, displayStat } from '../game/engine'

function artUrl(def) {
  return `${import.meta.env.BASE_URL}art/${def.art}`
}

function modifierLines(card) {
  const lines = []
  const collect = (stats, label) => {
    const parts = DIMENSIONS
      .filter((dim) => stats?.[dim.id])
      .map((dim) => `${dim.name}${stats[dim.id] > 0 ? '＋' : '−'}${Math.abs(stats[dim.id])}`)
    if (parts.length) lines.push(`${label}：${parts.join('、')}`)
  }
  collect(card.permanentStats, '永久修正')
  collect(card.tempStats, '临时修正')
  collect(card.auraStats, '光环修正')
  return lines
}

export default function CardView({ card, faceUp = true, compact = false, selected = false, disabled = false, onClick, onShowDetail, onHoverDetail, activeDimensions = null, className = '' }) {
  const def = definition(card)
  const interactive = Boolean(onClick)
  const keywords = card.keywords || def.keywords
  const rulesRef = useRef(null)
  const [clamped, setClamped] = useState(false)

  useEffect(() => {
    const element = rulesRef.current
    if (element && !compact) setClamped(element.scrollHeight > element.clientHeight + 1)
  }, [def.text, compact])

  const handleRulesClick = (event) => {
    if (!onShowDetail) return
    event.stopPropagation()
    onShowDetail(card)
  }
  const handleRulesEnter = (event) => {
    if (!onHoverDetail || !clamped) return
    onHoverDetail(card, { x: event.clientX, y: event.clientY })
  }
  const handleRulesLeave = () => {
    if (!onHoverDetail || !clamped) return
    onHoverDetail(null)
  }

  return (
    <div
      className={`game-card ${compact ? 'compact' : ''} ${selected ? 'selected' : ''} ${disabled ? 'disabled' : ''} ${faceUp ? '' : 'face-down'} ${className}`}
      onClick={disabled ? undefined : onClick}
      onKeyDown={interactive ? (event) => {
        if ((event.key === 'Enter' || event.key === ' ') && !disabled) onClick?.()
      } : undefined}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive && !disabled ? 0 : undefined}
      aria-label={faceUp ? `${def.id} ${def.name}` : '暗牌'}
    >
      {!faceUp ? (
        <div className="card-back">
          <div className="back-orbit"><span>WE</span></div>
          <small>UNOBSERVED</small>
        </div>
      ) : (
        <>
          <div className="card-art-wrap">
            <img src={artUrl(def)} alt={`${def.name}卡图`} className="card-art" draggable="false" />
            <span className={`level level-${def.level}`}>{def.level}</span>
            <span className="card-series">{def.series}</span>
            {def.id === 'O1000' && <span className="system-tag">系统备用卡</span>}
          </div>
          <div className="card-heading">
            <span className="card-id">{def.id}</span>
            <strong>{def.name}</strong>
          </div>
          <div className="card-stats">
            {DIMENSIONS.map((dim) => (
              <div key={dim.id} style={{ '--dim-color': dim.color }} title={dim.name} className={activeDimensions?.includes(dim.id) ? 'dim-active' : ''}>
                <span>{dim.short}</span><b>{displayStat(card, dim.id)}</b>
              </div>
            ))}
          </div>
          {!compact && (
            <div
              className={`card-rules ${onShowDetail ? 'rules-clickable' : ''} ${clamped ? 'clamped' : ''}`}
              ref={rulesRef}
              onClick={handleRulesClick}
              onMouseEnter={handleRulesEnter}
              onMouseLeave={handleRulesLeave}
            >
              {keywords.length > 0 && <div className="keyword-row">{keywords.map((word) => <span key={word}>｛{word}｝</span>)}</div>}
              {card.triggerRemaining != null && <div className="trigger-count">显现剩余 {card.triggerRemaining}</div>}
              <p>{def.text}</p>
            </div>
          )}
          {!compact && <div className="card-flavor">{def.flavor}</div>}
        </>
      )}
    </div>
  )
}

export function CardDetailContent({ card }) {
  const def = definition(card)
  const keywords = card.keywords || def.keywords
  return (
    <div className="card-detail-content">
      {keywords.length > 0 && <div className="keyword-row">{keywords.map((word) => <span key={word}>｛{word}｝</span>)}</div>}
      <p className="card-detail-text">{def.text}</p>
      {card.triggerRemaining != null && <div className="trigger-count">显现剩余 {card.triggerRemaining}</div>}
      {modifierLines(card).map((line) => <div key={line} className="modifier-line">{line}</div>)}
      <div className="card-flavor">{def.flavor}</div>
    </div>
  )
}
