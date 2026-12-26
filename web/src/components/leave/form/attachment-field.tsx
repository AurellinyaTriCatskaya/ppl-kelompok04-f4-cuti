import { useState } from 'react'
import { FieldLabel } from '../../atoms/field-label'
import { FileList } from '../../molecules/file-list'
import { UploadZone } from '../../molecules/upload-zone'
import { formatSize } from '../../../lib/format-date'
import { uploadLeaveAttachment } from '../../../lib/leave-api'
import { ATTACHMENT_ACCEPT, ATTACHMENT_HINT, checkAttachment } from './attachment-rules'
import type { FormAttachment } from './form-values'

type AttachmentFieldProps = {
  label: string
  attachments: FormAttachment[]
  onChange: (next: FormAttachment[]) => void
  onReject: (message: string) => void
  disabled?: boolean
  error?: boolean
}

/** Lampiran wajib cuti sakit dan melahirkan. Berkas yang ditolak dilaporkan lewat onReject. */
export function AttachmentField({ label, attachments, onChange, onReject, disabled, error }: AttachmentFieldProps) {
  const [uploading, setUploading] = useState<string | null>(null)

  // Berkas langsung diunggah ke layanan (API-K04-06); attachmentId dari layanan yang dipakai saat mengirim pengajuan.
  // Layanan memeriksa ulang jenis berkas dari isinya, jadi penolakan dari layanan juga diteruskan ke onReject.
  async function add(file: File) {
    setUploading(file.name)
    try {
      const up = await uploadLeaveAttachment(file)
      onChange([...attachments, { attachmentId: up.attachmentId, fileName: up.fileName, sizeBytes: up.sizeBytes }])
    } catch (err) {
      onReject(err instanceof Error ? err.message : 'Berkas gagal diunggah. Coba lagi.')
    } finally {
      setUploading(null)
    }
  }

  const files = attachments.map((a) => ({
    id: a.attachmentId,
    name: a.fileName,
    meta: a.sizeBytes ? formatSize(a.sizeBytes) : undefined,
  }))

  return (
    <div>
      <FieldLabel id="attachment-label" required>
        {label}
      </FieldLabel>
      <UploadZone
        accept={ATTACHMENT_ACCEPT}
        hint={uploading ? `Mengunggah ${uploading}...` : ATTACHMENT_HINT}
        check={checkAttachment}
        onFile={add}
        onReject={onReject}
        disabled={disabled || uploading !== null}
        error={error}
        labelledBy="attachment-label"
      />
      <FileList
        files={files}
        onRemove={disabled || uploading ? undefined : (id) => onChange(attachments.filter((a) => a.attachmentId !== id))}
      />
    </div>
  )
}
