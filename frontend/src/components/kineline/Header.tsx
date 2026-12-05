import { useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { cn } from './cn'
import { Logo } from './Logo'

export interface NavItem {
  label: string
  to: string
  /** Sous-menu déroulant (ex. Aqualine → Aquabike, Aquagym…) */
  children?: NavItem[]
}

interface HeaderProps {
  items: NavItem[]
  /** Bouton à droite du menu, ex. <Button size="sm">Réserver</Button> */
  action?: ReactNode
  /** `light` = fond gris clair (site public), `dark` = fond teal */
  tone?: 'light' | 'dark'
  /** Le header reste collé en haut pendant le défilement */
  sticky?: boolean
}

// Menu complet à partir de `lg` (1024px), burger en dessous
export function Header({ items, action, tone = 'light', sticky = true }: HeaderProps) {
  const [open, setOpen] = useState(false)
  const dark = tone === 'dark'

  const bg = dark ? 'bg-kl-teal-dark' : 'bg-kl-grey-200'
  const linkColor = dark ? 'text-white' : 'text-kl-teal'

  return (
    <header className={cn('z-50 w-full', bg, sticky && 'sticky top-0')}>
      <div className="relative mx-auto flex min-h-21 max-w-kl items-center justify-between gap-6 px-6">
        <Link to="/" className="inline-flex shrink-0" aria-label="Accueil Kineline">
          <Logo tone={dark ? 'white' : 'teal'} height={34} />
        </Link>

        {/* Burger (mobile) */}
        <button
          type="button"
          className="flex cursor-pointer flex-col gap-1.25 border-0 bg-transparent p-2.5 lg:hidden"
          aria-expanded={open}
          aria-controls="kl-main-nav"
          aria-label={open ? 'Fermer le menu' : 'Ouvrir le menu'}
          onClick={() => setOpen((v) => !v)}
        >
          {[0, 1, 2].map((i) => (
            <span key={i} className={cn('h-0.75 w-6', dark ? 'bg-white' : 'bg-kl-teal')} />
          ))}
        </button>

        <nav
          id="kl-main-nav"
          className={cn(
            // mobile : panneau déroulant sous le header
            'absolute inset-x-0 top-full flex-col items-stretch px-6 pt-4 pb-6 shadow-lg',
            bg,
            open ? 'flex' : 'hidden',
            // desktop : menu en ligne
            'lg:static lg:flex lg:flex-row lg:items-center lg:gap-6 lg:p-0 lg:shadow-none',
          )}
        >
          <ul className="m-0 flex list-none flex-col p-0 lg:flex-row lg:flex-wrap lg:justify-end">
            {items.map((item) => (
              <li key={item.label} className="group/item relative">
                <NavLink
                  to={item.to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex items-center gap-1 py-3.5 text-[13px] leading-none font-bold uppercase no-underline lg:px-3.5 lg:py-7.5',
                      linkColor,
                      // trait lime sous le lien survolé ou actif (desktop)
                      'after:absolute after:inset-x-3.5 after:bottom-5 after:h-0.75 after:origin-left after:bg-kl-lime-strong after:transition-transform after:duration-200 max-lg:after:hidden',
                      isActive ? 'after:scale-x-100' : 'after:scale-x-0 hover:after:scale-x-100',
                    )
                  }
                >
                  {item.label}
                  {item.children && (
                    <span className="text-[10px]" aria-hidden="true">
                      ▾
                    </span>
                  )}
                </NavLink>

                {item.children && (
                  <ul
                    className={cn(
                      'm-0 list-none',
                      // mobile : liste indentée toujours visible
                      'pb-2 pl-4',
                      // desktop : bloc teal qui apparaît au survol
                      'lg:invisible lg:absolute lg:top-full lg:left-0 lg:min-w-60 lg:translate-y-1.5 lg:border-t-3 lg:border-kl-lime lg:bg-kl-teal lg:px-0 lg:py-2 lg:opacity-0 lg:transition-all lg:duration-200',
                      'lg:group-focus-within/item:visible lg:group-focus-within/item:translate-y-0 lg:group-focus-within/item:opacity-100',
                      'lg:group-hover/item:visible lg:group-hover/item:translate-y-0 lg:group-hover/item:opacity-100',
                    )}
                  >
                    {item.children.map((child) => (
                      <li key={child.label}>
                        <NavLink
                          to={child.to}
                          onClick={() => setOpen(false)}
                          className={cn(
                            'block py-1.5 text-[13px] font-semibold uppercase no-underline hover:text-kl-lime-strong',
                            linkColor,
                            'lg:px-5 lg:py-2 lg:text-white lg:hover:text-kl-lime',
                          )}
                        >
                          {child.label}
                        </NavLink>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
          {action && <div className="mt-2 lg:mt-0">{action}</div>}
        </nav>
      </div>
    </header>
  )
}
