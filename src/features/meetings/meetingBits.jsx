import { useMemo } from 'react'
import { format } from 'date-fns'
import { Pill } from '../../components/ui/Badges'
import { AvatarGroup } from '../../components/ui/Avatar'
import { useCurrentUser } from '../../store/selectors'
import { useProjectsStore } from '../../store/projectsStore'
import { useMeetingsStore } from '../../store/meetingsStore'
import { USERS } from '../../mock/users'
import { visibleParticipants, organizerView } from '../../lib/meetingRules'

export const STATUS = {
  LIVE: { label: 'Live now', tone: 'success' },
  SCHEDULED: { label: 'Upcoming', tone: 'info' },
  ENDED: { label: 'Ended', tone: 'neutral' },
}
export const StatusPill = ({ status }) => <Pill tone={STATUS[status].tone} dot>{STATUS[status].label}</Pill>

export const whenLabel = (iso) => format(new Date(iso), 'EEE, d MMM · h:mm a')
export const endTime = (m) => format(new Date(new Date(m.starts_at).getTime() + m.duration_min * 60000), 'h:mm a')

/** Signed-in user + the data every meeting screen needs to apply the visibility rules. */
export function useMeetingCtx() {
  const me = useCurrentUser()
  const projects = useProjectsStore((s) => s.projects)
  const members = useProjectsStore((s) => s.members)
  const meetings = useMeetingsStore((s) => s.meetings)
  const ctx = useMemo(() => ({ users: USERS, projects, members, meetings }), [projects, members, meetings])
  return { me, ctx }
}

/** What this viewer may know about a meeting's people (clients: Project Lead + own company only). */
export function peopleOf(meeting, me, ctx) {
  const people = visibleParticipants(meeting, me, ctx)
  const org = organizerView(meeting, me, ctx)
  return { people, organizer: org, hostId: meeting.organizer_id }
}

export const PeopleStack = ({ people, max = 4 }) => <AvatarGroup users={people} max={max} size={28} />
