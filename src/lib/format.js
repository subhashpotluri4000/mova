import { formatDistanceToNowStrict, format } from 'date-fns'

export const getInitials = (name = '') =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')

export const timeAgo = (iso) => {
  const s = formatDistanceToNowStrict(new Date(iso), { addSuffix: true })
  return s.replace('seconds', 's').replace('minutes', 'min').replace('hours', 'h').replace('days', 'd')
}

export const shortDate = (iso) => format(new Date(iso), 'd MMM yyyy')

export const greeting = (date = new Date()) => {
  const h = date.getHours()
  if (h < 12) return 'Good morning'
  if (h < 18) return 'Good afternoon'
  return 'Good evening'
}

export const hours = (n) => `${Math.round(n * 10) / 10}h`
