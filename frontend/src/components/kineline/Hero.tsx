import type { ReactNode } from 'react'
import { Logo } from './Logo'

interface HeroProps {
  /** Grand titre (ex. « KINELINE ») */
  title: string
  /** Sous-titre (ex. « Lifeline to your vitality ») */
  tagline?: string
  /** Bouton(s) sous le titre */
  actions?: ReactNode
  /** Image de fond optionnelle (photo) */
  image?: string
  /**
   * Image détourée (PNG transparent, ex. des personnes) posée en bas du bandeau,
   * entre le titre et le sous-titre, comme sur kineline.be. Le bandeau devient plus haut.
   */
  cutout?: string
  /** Affiche le grand « K » du logo en filigrane */
  watermark?: boolean
}

/** Bandeau d'accueil : grand bloc teal arrondi, titre géant, CTA lime */
export function Hero({ title, tagline, actions, image, cutout, watermark = true }: HeroProps) {
  if (cutout) {
    return (
      <section className="px-4 pb-4">
        <div className="relative flex min-h-140 flex-col items-center overflow-hidden rounded-b-kl bg-kl-teal px-6 pt-16 text-center lg:min-h-170">
          {watermark && (
            <Logo
              variant="mark"
              tone="current"
              title=""
              className="pointer-events-none absolute top-1/2 left-1/2 h-[120%] -translate-x-1/2 -translate-y-1/2 text-kl-teal-dark opacity-55"
            />
          )}
          {/* le titre passe derrière les personnes */}
          <h1 className="relative text-[clamp(56px,15vw,200px)] leading-[0.9] font-black tracking-[0.01em] text-white">
            {title}
          </h1>
          <img
            src={cutout}
            alt=""
            className="pointer-events-none absolute bottom-0 left-1/2 w-[min(100%,820px)] -translate-x-1/2 select-none"
          />
          <div className="relative mt-auto flex flex-col items-center gap-6 pb-12">
            {tagline && (
              <p className="text-[clamp(22px,4vw,48px)] leading-[1.1] font-extrabold text-white uppercase text-shadow-lg">
                {tagline}
              </p>
            )}
            {actions && <div className="flex flex-wrap justify-center gap-4">{actions}</div>}
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="px-4 pb-4">
      <div className="relative flex min-h-115 items-center justify-center overflow-hidden rounded-b-kl bg-kl-teal px-6 py-16">
        {watermark && (
          // « K » géant en filigrane, un ton plus sombre
          <Logo
            variant="mark"
            tone="current"
            title=""
            className="pointer-events-none absolute top-1/2 left-1/2 h-[120%] -translate-x-1/2 -translate-y-1/2 text-kl-teal-dark opacity-55"
          />
        )}
        {image && (
          <img src={image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35 mix-blend-luminosity" />
        )}
        <div className="relative flex flex-col items-center gap-4 text-center">
          <h1 className="text-[clamp(56px,13vw,170px)] leading-[0.9] font-black tracking-[0.01em] text-white">{title}</h1>
          {tagline && (
            <p className="text-[clamp(22px,4vw,48px)] leading-[1.1] font-extrabold text-white uppercase text-shadow-lg">
              {tagline}
            </p>
          )}
          {actions && <div className="mt-6 flex flex-wrap justify-center gap-4">{actions}</div>}
        </div>
      </div>
    </section>
  )
}
