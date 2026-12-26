import { useState } from 'react'
import { openLeaveAttachment } from '../../../lib/leave-api'
import type { LeaveAttachment } from '../../../types/leave'

/** Nama lampiran yang bisa diklik untuk membuka berkasnya (API-K04-06). Gagal membuka ditampilkan di bawahnya. */
export function AttachmentLinks({ attachments, empty }: { attachments: LeaveAttachment[]; empty: string }) {
  const [problem, setProblem] = useState<string | null>(null)
  if (attachments.length === 0) return <>{empty}</>
  return (
    <span className="flex flex-col gap-1">
      <span className="flex flex-wrap gap-x-3 gap-y-1">
        {attachments.map((a) => (
          <button
            key={a.attachmentId}
            type="button"
            className="text-left font-medium text-navy underline-offset-2 hover:underline"
            onClick={() => {
              setProblem(null)
              openLeaveAttachment(a.attachmentId).catch((err: unknown) =>
                setProblem(err instanceof Error ? err.message : 'Lampiran gagal dibuka.'),
              )
            }}
          >
            {a.fileName}
          </button>
        ))}
      </span>
      {problem && (
        <span role="alert" className="text-xs text-danger">
          {problem}
        </span>
      )}
    </span>
  )
}
