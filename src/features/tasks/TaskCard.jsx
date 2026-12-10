import { MoreHorizontal, ArrowRightLeft, Check, MessageSquareWarning } from 'lucide-react'
import Avatar from '../../components/ui/Avatar'
import { PriorityBadge, TagBadge } from '../../components/ui/Badges'
import { Dropdown, DropdownItem, DropdownHeading } from '../../components/ui/Dropdown'
import { DueChip, VisibilityIcon } from './TaskBits'
import { TASK_STATUSES } from '../../lib/constants'

/**
 * One card on the Kanban board. Click (or Enter) opens the task; if the viewer may move tasks the card is
 * draggable AND has a "Move to…" menu, which is the keyboard / touch-friendly alternative to dragging.
 */
export default function TaskCard({ task, assignee, hasClient, canMove, dragging, landed, onOpen, onMove, onDragStart, onDragEnd, hours, changeRequest }) {
  return (
    <article
      className={`ap-task ${dragging ? 'is-dragging' : ''} ${canMove ? 'is-draggable' : ''} ${landed ? 'is-landed' : ''}`}
      data-task={task.key}
      draggable={canMove}
      onDragStart={(e) => { e.dataTransfer.setData('text/plain', task.id); e.dataTransfer.effectAllowed = 'move'; onDragStart?.(task) }}
      onDragEnd={() => onDragEnd?.()}
      onClick={() => onOpen(task)}
      onKeyDown={(e) => { if (e.key === 'Enter' && e.target === e.currentTarget) onOpen(task) }}
      tabIndex={0}
      role="button"
      aria-label={`${task.key} ${task.title}`}
    >
      <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
        <span className="ap-task__key">{task.key}</span>
        <span className="d-flex align-items-center gap-1">
          <VisibilityIcon visible={task.is_visible_to_client} hasClient={hasClient} />
          {canMove && (
            <span onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
              <Dropdown
                panelStyle={{ minWidth: 190 }}
                trigger={() => <button className="ap-icon-btn ap-task__menu" aria-label={`Move ${task.key}`}><MoreHorizontal size={16} /></button>}
              >
                {(close) => (
                  <>
                    <DropdownHeading>Move to</DropdownHeading>
                    {TASK_STATUSES.map((s) => (
                      <DropdownItem key={s.value} icon={s.value === task.status ? Check : ArrowRightLeft} active={s.value === task.status} onClick={() => { close(); onMove(task, s.value) }}>{s.label}</DropdownItem>
                    ))}
                  </>
                )}
              </Dropdown>
            </span>
          )}
        </span>
      </div>
      <h4 className="ap-task__title">{task.title}</h4>
      {changeRequest && <div className="ap-task__cr" data-testid="cr-chip" title={changeRequest.detail}><MessageSquareWarning size={12} /> Client requested changes</div>}
      <div className="d-flex flex-wrap gap-1 mb-2">
        <PriorityBadge priority={task.priority} />
        <TagBadge tag={task.tag} />
      </div>
      <div className="ap-task__foot">
        <DueChip task={task} />
        <span className="d-flex align-items-center gap-2">
          {hours > 0 && <span className="text-faint tabular" style={{ fontSize: '0.74rem' }}>{Math.round(hours * 10) / 10}h</span>}
          {assignee ? <Avatar user={assignee} size={24} /> : <span className="ap-task__unassigned" title="Unassigned" aria-label="Unassigned" />}
        </span>
      </div>
    </article>
  )
}
