import React from 'react'

export function scoreColor (score) {
  if (score >= 90) return { text: 'text-emerald-600', bg: 'bg-emerald-100', ring: '#10b981', label: 'Excelente' }
  if (score >= 70) return { text: 'text-green-600',   bg: 'bg-green-100',   ring: '#22c55e', label: 'Bueno'      }
  if (score >= 40) return { text: 'text-amber-600',   bg: 'bg-amber-100',   ring: '#f59e0b', label: 'Mejorar'    }
  return               { text: 'text-red-600',     bg: 'bg-red-100',     ring: '#ef4444', label: 'Crítico'    }
}

export default function SEOScore ({ score = 0, size = 'md' }) {
  const { text, ring, label } = scoreColor(score)
  const radius       = size === 'lg' ? 36 : size === 'sm' ? 20 : 28
  const strokeWidth  = size === 'lg' ? 4  : 3
  const circum       = 2 * Math.PI * radius
  const offset       = circum - (score / 100) * circum
  const svgSize      = (radius + strokeWidth) * 2 + 4
  const textSize     = size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-xs' : 'text-base'

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative inline-flex items-center justify-center">
        <svg width={svgSize} height={svgSize} className="-rotate-90">
          <circle cx={svgSize/2} cy={svgSize/2} r={radius} fill="none"
            stroke="#e2e8f0" strokeWidth={strokeWidth} />
          <circle cx={svgSize/2} cy={svgSize/2} r={radius} fill="none"
            stroke={ring} strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circum}
            strokeDashoffset={offset}
            className="score-ring"
          />
        </svg>
        <span className={`absolute font-bold ${textSize} ${text}`}>{score}</span>
      </div>
      {size !== 'sm' && <span className={`text-xs font-medium ${text}`}>{label}</span>}
    </div>
  )
}

export function ScoreBadge ({ score }) {
  const { text, bg, label } = scoreColor(score)
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${text} ${bg}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {score} · {label}
    </span>
  )
}
