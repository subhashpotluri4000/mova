// Sorts each activity entry into a simple type for the Recent Activity filters.
export const ACTIVITY_TYPES = [
  { value: 'move', label: 'Task moves' },
  { value: 'created', label: 'Created' },
  { value: 'approval', label: 'Client approvals' },
  { value: 'update', label: 'Client updates' },
  { value: 'milestone', label: 'Milestones' },
  { value: 'time', label: 'Time logged' },
  { value: 'team', label: 'Team changes' },
  { value: 'other', label: 'Other' },
]

export function activityType(a) {
  const t = a.text ?? ''
  if (a.kind === 'APPROVED' || a.kind === 'CHANGES_REQUESTED') return 'approval'
  if (a.kind === 'UPDATE') return 'update'
  if (a.kind === 'MILESTONE') return 'milestone'
  if (a.to || /^moved /.test(t)) return 'move'
  if (/^created /.test(t)) return 'created'
  if (/^logged |time entry/.test(t)) return 'time'
  if (/to the team$|^added |^removed /.test(t)) return 'team'
  return 'other'
}
