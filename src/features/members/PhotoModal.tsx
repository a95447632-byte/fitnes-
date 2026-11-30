import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation } from '@tanstack/react-query'
import { membersApi } from '@/api/client'
import { useAuthStore } from '@/store/auth'
import { Button, Icon, Modal } from '@/shared/ui'
import type { Member } from '@/shared/types'

/**
 * Rasm base64 ko'rinishida localStorage'da saqlanadi (5 MB umumiy limit).
 * 300 KB rasm ~400 KB matn — 10 ta rasmda limit tugaydi. Shuning uchun
 * 80 KB'gacha siqamiz: 320×320 avatar uchun sifat yetarli.
 */
const MAX_BYTES = 80 * 1024
const SIZE = 320

/** Canvas'ga kvadrat kesib, JPEG sifatini 300 KB'gacha tushirib yozadi */
function renderSquare(
  canvas: HTMLCanvasElement,
  source: CanvasImageSource,
  sw: number,
  sh: number,
): string {
  canvas.width = SIZE
  canvas.height = SIZE
  const ctx = canvas.getContext('2d')!
  const side = Math.min(sw, sh)
  ctx.drawImage(source, (sw - side) / 2, (sh - side) / 2, side, side, 0, 0, SIZE, SIZE)
  let quality = 0.8
  let dataUrl = canvas.toDataURL('image/jpeg', quality)
  while (dataUrl.length > MAX_BYTES && quality > 0.3) {
    quality -= 0.1
    dataUrl = canvas.toDataURL('image/jpeg', quality)
  }
  return dataUrl
}

export default function PhotoModal({
  open,
  onClose,
  member,
  onSaved,
}: {
  open: boolean
  onClose: () => void
  member: Member
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const user = useAuthStore((s) => s.user)!
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [streaming, setStreaming] = useState(false)
  const [preview, setPreview] = useState<string | null>(member.photoUrl ?? null)
  const [error, setError] = useState<string | null>(null)

  const startCamera = async () => {
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 480, height: 480 } })
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        setStreaming(true)
      }
    } catch {
      setError(t('members.card.photoError'))
    }
  }

  const stopCamera = () => {
    const stream = videoRef.current?.srcObject as MediaStream | null
    stream?.getTracks().forEach((tr) => tr.stop())
    if (videoRef.current) videoRef.current.srcObject = null
    setStreaming(false)
  }

  const capture = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return
    setPreview(renderSquare(canvas, video, video.videoWidth, video.videoHeight))
    stopCamera()
  }

  const onFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = () => {
      const img = new Image()
      img.onload = () => {
        if (canvasRef.current) {
          setPreview(renderSquare(canvasRef.current, img, img.width, img.height))
        }
      }
      img.src = reader.result as string
    }
    reader.readAsDataURL(file)
  }

  const save = useMutation({
    mutationFn: () => membersApi.update(member.id, { photoUrl: preview ?? undefined }, user),
    onSuccess: () => {
      onSaved()
      onClose()
    },
  })

  const close = () => {
    stopCamera()
    onClose()
  }

  // Modal yopilganda yoki komponent yo'qolganda kamera albatta o'chiriladi —
  // aks holda kamera indikatori yoniq qolib ketadi.
  useEffect(() => {
    const el = videoRef.current
    const stop = () => {
      const stream = el?.srcObject as MediaStream | null
      stream?.getTracks().forEach((tr) => tr.stop())
      if (el) el.srcObject = null
    }
    if (!open) {
      stop()
      setStreaming(false)
    }
    return stop
  }, [open])

  return (
    <Modal
      open={open}
      onClose={close}
      title={t('members.card.photo')}
      subtitle={member.fullName}
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button onClick={() => save.mutate()} loading={save.isPending} disabled={!preview}>
            {t('common.save')}
          </Button>
        </>
      }
    >
      <div className="flex flex-col items-center gap-3">
        <div className="relative h-56 w-56 overflow-hidden rounded-2xl bg-ink-100 ring-1 ring-inset ring-ink-200">
          {streaming ? (
            <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
          ) : preview ? (
            <img src={preview} alt="preview" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-ink-300">
              <Icon name="camera" className="h-10 w-10" />
            </div>
          )}
        </div>
        <canvas ref={canvasRef} className="hidden" />
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) onFile(f)
          }}
        />
        {error && <p className="text-xs text-danger-600">{error}</p>}
        <div className="flex flex-wrap justify-center gap-2">
          {streaming ? (
            <Button size="sm" onClick={capture} icon={<Icon name="camera" className="h-4 w-4" />}>
              {t('members.card.photoTake')}
            </Button>
          ) : (
            <Button size="sm" variant="outline" onClick={startCamera} icon={<Icon name="camera" className="h-4 w-4" />}>
              {t('members.card.photoRetake')}
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => fileRef.current?.click()}
            icon={<Icon name="upload" className="h-4 w-4" />}
          >
            {t('members.card.photoUpload')}
          </Button>
        </div>
        <p className="text-center text-2xs text-ink-400">{t('members.card.photoHint')}</p>
      </div>
    </Modal>
  )
}
