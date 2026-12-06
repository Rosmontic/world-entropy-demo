import { SIGNATURE_MAP, signatureText } from '../game/engine'

function artUrl(def) {
  return `${import.meta.env.BASE_URL}art/${def.art || 'whiteboard.svg'}`
}

export default function SignatureCard({ signature, onClick, className = '' }) {
  const def = SIGNATURE_MAP[signature?.id || signature]
  if (!def) return null
  const instance = typeof signature === 'object' ? signature : null
  const interactive = Boolean(onClick)
  return (
    <div
      className={`signature-card ${interactive ? 'clickable' : ''} ${className}`}
      onClick={onClick}
      onKeyDown={interactive ? (event) => {
        if (event.key === 'Enter' || event.key === ' ') onClick()
      } : undefined}
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={`署名 ${def.id} ${def.name}`}
    >
      <div className="card-art-wrap signature-art-wrap">
        <img src={artUrl(def)} alt={`${def.name}卡图`} className="card-art" draggable="false" />
        <span className="card-series signature-series">署名</span>
      </div>
      <div className="card-heading">
        <span className="card-id">{def.id}</span>
        <strong>{def.name}</strong>
      </div>
      <div className="card-rules signature-rules">
        {instance?.chargesRemaining != null && <div className="trigger-count">巡礼剩余 {instance.chargesRemaining}</div>}
        <p>{signatureText(instance || def)}</p>
      </div>
      <div className="card-flavor">{def.flavor}</div>
    </div>
  )
}

export function signatureDetailText(signature) {
  const def = SIGNATURE_MAP[signature?.id || signature]
  if (!def) return ''
  const lines = [signatureText(signature)]
  if (signature?.chargesRemaining != null) lines.push(`巡礼剩余次数：${signature.chargesRemaining}`)
  return lines.join('\n')
}
