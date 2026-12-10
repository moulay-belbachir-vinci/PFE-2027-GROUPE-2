import { Fragment, type ReactNode } from 'react'
import { cn } from './cn'

export interface TableColumn<T> {
  /** Identifiant unique de la colonne (clé React) */
  key: string
  /** Texte de l'en-tête (affiché en majuscules) */
  header: string
  /** Contenu de la cellule pour une ligne */
  render: (row: T) => ReactNode
  /**
   * Colonne secondaire : cachée sur mobile, son contenu s'affiche alors en petit sous la
   * première colonne (ex. l'email sous le nom). La première colonne ne peut pas l'être.
   */
  secondary?: boolean
  /** Classes de l'en-tête et des cellules de la colonne (ex. une largeur : "w-56") */
  className?: string
}

export interface TableProps<T> {
  /** Les colonnes, dans l'ordre ; la première identifie la ligne (en gras) */
  columns: readonly TableColumn<T>[]
  rows: readonly T[]
  /** Clé React unique de chaque ligne (souvent son id) */
  rowKey: (row: T) => string
  /** Message à la place des lignes quand `rows` est vide */
  emptyMessage?: ReactNode
  /**
   * Ligne intercalaire pleine largeur affichée avant une ligne (ex. « Pause de 15 min » entre deux
   * créneaux) ; `null` = pas de ligne. Ne compte pas dans l'alternance blanc / gris.
   */
  rowSeparator?: (row: T, index: number) => ReactNode
  /** Titre du tableau pour les lecteurs d'écran (pas affiché) */
  caption?: string
  className?: string
}

/**
 * Tableau Kineline : en-tête teal en majuscules, lignes alternées blanc / gris clair.
 * Pleine largeur et sans défilement horizontal (un conteneur overflow couperait les listes
 * déroulantes ouvertes dans les dernières lignes) : sur mobile, les colonnes `secondary`
 * passent sous la première colonne.
 *
 * Générique : `T` est le type d'une ligne, déduit de `rows` (`<Table rows={users} …>` -> T = UserAccount).
 */
export function Table<T>({
  columns,
  rows,
  rowKey,
  emptyMessage = 'Aucune donnée.',
  rowSeparator,
  caption,
  className,
}: TableProps<T>) {
  const [first, ...others] = columns
  const secondary = others.filter((column) => column.secondary)

  return (
    <table className={cn('w-full border-collapse text-left', className)}>
      {caption && <caption className="sr-only">{caption}</caption>}
      <thead className="bg-kl-teal text-[13px] tracking-wide text-white uppercase">
        <tr>
          {columns.map((column) => (
            <th
              key={column.key}
              scope="col"
              className={cn('py-3 font-bold', column.secondary ? 'hidden px-4 sm:table-cell' : 'px-3 sm:px-4', column.className)}
            >
              {column.header}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0 ? (
          <tr className="border-b border-kl-grey-200 bg-white">
            <td colSpan={columns.length} className="px-3 py-6 text-center sm:px-4">
              {emptyMessage}
            </td>
          </tr>
        ) : (
          rows.map((row, index) => {
            const separator = rowSeparator?.(row, index)
            return (
              <Fragment key={rowKey(row)}>
                {separator != null && separator !== false && (
                  <tr className="border-b border-kl-grey-200 bg-white">
                    <td colSpan={columns.length} className="px-3 py-1.5 sm:px-4">
                      {separator}
                    </td>
                  </tr>
                )}
                {/* l'alternance suit l'index (pas :nth-child, que les lignes intercalaires décaleraient) */}
                <tr className={cn('border-b border-kl-grey-200', index % 2 === 0 ? 'bg-white' : 'bg-kl-grey-100')}>
                  {first && (
                    <td className={cn('px-3 py-3 font-semibold text-kl-grey-900 sm:px-4', first.className)}>
                      {first.render(row)}
                      {/* mobile uniquement : les colonnes secondaires (cachées, display: none) sous la première */}
                      {secondary.map((column) => (
                        <span key={column.key} className="block text-sm font-normal break-all text-kl-grey-500 sm:hidden">
                          {column.render(row)}
                        </span>
                      ))}
                    </td>
                  )}
                  {others.map((column) => (
                    <td
                      key={column.key}
                      className={cn('py-3', column.secondary ? 'hidden px-4 sm:table-cell' : 'px-3 sm:px-4', column.className)}
                    >
                      {column.render(row)}
                    </td>
                  ))}
                </tr>
              </Fragment>
            )
          })
        )}
      </tbody>
    </table>
  )
}
