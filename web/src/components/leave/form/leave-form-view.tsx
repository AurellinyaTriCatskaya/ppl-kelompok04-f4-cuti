import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button } from '../../atoms/button'
import { PageHeading } from '../../organisms/page-heading'
import { useSession } from '../../../lib/session'
import { DraftList } from './draft-list'
import { DraftStatus } from './draft-status'
import { liveCheck } from './form-check'
import { LeaveFormFields } from './leave-form-fields'
import { LEAVE_TYPE_RULES } from './leave-type-rules'
import { RulesCard, RulesDisclosure } from './rules-card'
import { SubmitConfirmModal } from './submit-confirm-modal'
import { availableOf, useAnnualBalance } from './use-annual-balance'
import { useLeaveForm } from './use-leave-form'
import { useLeaveFormActions } from './use-leave-form-actions'

/** Kerangka UI-K04-02: judul dan status draf, kartu formulir, ketentuan, dan daftar draf. */
export function LeaveFormView({ draftId }: { draftId: string | null }) {
  const navigate = useNavigate()
  const { today } = useSession()
  const form = useLeaveForm(draftId)
  const { mode, values } = form
  const balance = useAnnualBalance(values.startDate)
  const liveContext = { today, availableDays: availableOf(balance.data) }
  const actions = useLeaveFormActions(form, liveContext)
  const [confirming, setConfirming] = useState(false)
  // Isian terkunci selama draf belum dibuka untuk diubah, dan selama menunggu respons (board "Sedang mengirim").
  const locked = mode === 'view' || mode === 'loading' || actions.busy
  const variant = LEAVE_TYPE_RULES[values.leaveType].variant

  function onSend() {
    // Draf terkunci sudah lolos pemeriksaan saat disimpan; layanan tetap memeriksa ulang saat dikirim.
    if (mode !== 'view' && !actions.validate()) return
    setConfirming(true)
  }

  function onConfirm() {
    setConfirming(false)
    actions.submit()
  }

  function onCancel() {
    if (mode === 'edit') form.cancelEdit()
    else navigate('/cuti')
  }

  return (
    <>
      <PageHeading
        title="Ajukan cuti"
        crumbs={[{ label: 'Cuti', to: '/cuti' }, { label: variant ? `Ajukan cuti · varian: ${variant}` : 'Ajukan cuti' }]}
        action={<DraftStatus mode={mode} onEdit={form.startEdit} />}
      />
      <div className="grid gap-4 sm:gap-6 lg:grid-cols-12">
        <div className="lg:hidden">
          <RulesDisclosure leaveType={values.leaveType} />
        </div>
        <section className="rounded-card border border-line bg-white p-5 shadow-card sm:p-8 lg:col-span-8">
          <form noValidate onSubmit={(e) => e.preventDefault()}>
            <LeaveFormFields form={form} locked={locked} balance={balance} live={liveCheck(values, liveContext)} />
            {/* Ponsel: tiga tombol sama lebar dalam satu baris (board Figma versi ponsel). */}
            <div className="mt-8 grid grid-cols-3 gap-2 border-t border-line-faint pt-5 sm:flex sm:flex-wrap sm:justify-end sm:gap-3">
              <Button variant="tertiary" onClick={onCancel} disabled={actions.busy}>
                Batal
              </Button>
              <Button
                onClick={actions.saveDraft}
                disabled={mode === 'view' || mode === 'loading'}
                loading={actions.pending === 'save'}
                loadingLabel="Menyimpan..."
              >
                Simpan draf
              </Button>
              <Button
                variant="primary"
                onClick={onSend}
                disabled={mode === 'loading' || actions.pending === 'save'}
                loading={actions.pending === 'submit'}
                loadingLabel="Mengirim..."
                className="sm:px-7"
              >
                Kirim
              </Button>
            </div>
          </form>
        </section>
        <aside className="flex flex-col gap-4 sm:gap-6 lg:col-span-4">
          <div className="hidden lg:block">
            <RulesCard leaveType={values.leaveType} />
          </div>
          <DraftList activeId={form.draft?.leaveRequestId ?? null} version={form.version} />
        </aside>
      </div>
      {confirming && <SubmitConfirmModal values={values} onConfirm={onConfirm} onCancel={() => setConfirming(false)} />}
    </>
  )
}
