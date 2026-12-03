import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Logo } from './Logo'

export interface FooterColumn {
  title: string
  /** Liens (navigation) ou contenu libre (adresses, téléphone…) */
  links?: { label: string; to: string }[]
  content?: ReactNode
}

interface FooterProps {
  tagline?: string
  columns: FooterColumn[]
  /** Ligne du bas (copyright…) */
  bottom?: ReactNode
}

export function Footer({ tagline, columns, bottom }: FooterProps) {
  return (
    <footer className="bg-kl-teal-dark text-sm text-white/80">
      <div className="mx-auto grid max-w-kl grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-10 px-6 py-16">
        <div className="flex flex-col gap-4">
          <Logo tone="white" height={38} />
          {tagline && <p className="font-semibold text-white">{tagline}</p>}
        </div>

        {columns.map((col) => (
          <div key={col.title}>
            <h4 className="mb-4 text-[15px] font-bold tracking-[0.04em] text-white">{col.title}</h4>
            {col.links && (
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <Link to={l.to} className="font-semibold text-white/70 no-underline transition-colors hover:text-kl-lime">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {/* Les <strong> du contenu libre deviennent des intitulés lime (« ADRESSES », « CONTACT ») */}
            {col.content && (
              <div className="[&_strong]:block [&_strong]:font-bold [&_strong]:text-kl-lime [&_strong]:uppercase">
                {col.content}
              </div>
            )}
          </div>
        ))}
      </div>

      {bottom && (
        <div className="border-t border-white/12 px-6 py-4 text-center text-xs font-semibold tracking-[0.06em] text-white/60 uppercase">
          {bottom}
        </div>
      )}
    </footer>
  )
}
