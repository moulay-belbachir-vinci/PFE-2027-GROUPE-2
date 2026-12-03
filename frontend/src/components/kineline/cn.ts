/** Assemble des classes CSS en ignorant les valeurs vides : cn('a', cond && 'b') */
export function cn(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(' ')
}
