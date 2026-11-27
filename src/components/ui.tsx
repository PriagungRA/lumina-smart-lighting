import type { ElementType, ReactNode } from 'react'
import { Activity } from 'lucide-react'

export function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description: string; action?: ReactNode }) {
  return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{description}</p></div>{action}</div>
}
export function Card({ children, className = '' }: { children: ReactNode; className?: string }) { return <section className={`card ${className}`}>{children}</section> }
export function CardTitle({ icon: Icon, label, hint, right }: { icon: ElementType; label: string; hint?: string; right?: ReactNode }) {
  return <div className="card-title"><div className="card-title-icon"><Icon size={16}/></div><div><h3>{label}</h3>{hint && <p>{hint}</p>}</div>{right && <div className="card-title-right">{right}</div>}</div>
}
export function MetricCard({ icon: Icon, label, value, unit, delta, tone = '' }: { icon: ElementType; label: string; value: string; unit: string; delta?: string; tone?: string }) {
  return <Card className="metric-card"><div className="metric-top"><div className={`metric-icon ${tone}`}><Icon size={17}/></div>{delta && <span className="metric-delta"><Activity size={12}/>{delta}</span>}</div><div className="metric-label">{label}</div><div className="metric-value">{value}<span>{unit}</span></div></Card>
}
