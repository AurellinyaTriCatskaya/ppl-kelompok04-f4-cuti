import { IconChevronDown } from '../../atoms/icons'
import { Card } from '../../organisms/card'
import { LEAVE_TYPE_LABEL } from '../../../lib/leave-labels'
import type { LeaveType } from '../../../types/leave'
import { LEAVE_TYPE_RULES } from './leave-type-rules'

function RulesBody({ leaveType }: { leaveType: LeaveType }) {
  const rule = LEAVE_TYPE_RULES[leaveType]
  return (
    <>
      <ul className="flex list-disc flex-col gap-2 px-6 pt-3 pb-6 pl-10 text-[13px] leading-relaxed text-ink-soft">
        {rule.rules.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
      {rule.note && (
        <p className="mx-6 mb-6 rounded-lg border border-dashed border-line-strong px-3 py-2.5 text-[11px] text-ink-muted">
          {rule.note}
        </p>
      )}
    </>
  )
}

/** Panel kanan: ketentuan jenis cuti yang sedang dipilih. */
export function RulesCard({ leaveType }: { leaveType: LeaveType }) {
  return (
    <Card title={`Ketentuan cuti ${LEAVE_TYPE_LABEL[leaveType].toLowerCase()}`}>
      <RulesBody leaveType={leaveType} />
    </Card>
  )
}

/** Ponsel: ketentuan dilipat di atas formulir agar isian langsung terlihat (board Figma versi ponsel). */
export function RulesDisclosure({ leaveType }: { leaveType: LeaveType }) {
  return (
    <details className="group rounded-card border border-line bg-white shadow-card">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3.5 text-[13px] font-medium text-ink [&::-webkit-details-marker]:hidden">
        Lihat ketentuan cuti {LEAVE_TYPE_LABEL[leaveType].toLowerCase()}
        <IconChevronDown className="shrink-0 text-ink-muted transition-transform group-open:rotate-180" />
      </summary>
      <div className="-mt-3">
        <RulesBody leaveType={leaveType} />
      </div>
    </details>
  )
}
