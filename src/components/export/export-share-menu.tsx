'use client'

import React, { useEffect, useState } from 'react'
import { useUser } from '@clerk/nextjs'
import { toast } from 'sonner'
import {
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Loader,
  Mail,
  MessageCircle,
  Share2,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/lib/utils'

import {
  blobToBase64,
  buildCsvBlob,
  buildPdfBlob,
  buildSummaryText,
  downloadBlob,
  ExportDocumentOptions,
  ExportRow,
  sanitizeFilename,
} from '@/lib/export/share-export'

interface ExportShareMenuProps extends ExportDocumentOptions {
  /** Linhas a exportar. Pode ser uma função para montar só ao clicar. */
  rows: ExportRow[] | (() => ExportRow[])
  disabled?: boolean
  label?: string
  className?: string
  size?: 'sm' | 'default'
}

type Dialogs = 'none' | 'preview' | 'email' | 'whatsapp'

export default function ExportShareMenu({
  rows,
  disabled,
  label = 'Exportar',
  className,
  size = 'sm',
  ...docOptions
}: ExportShareMenuProps) {
  const [dialog, setDialog] = useState<Dialogs>('none')
  const [snapshot, setSnapshot] = useState<ExportRow[]>([])

  const filename = sanitizeFilename(docOptions.filename)
  const options: ExportDocumentOptions = { ...docOptions, filename }

  const getRows = () => (typeof rows === 'function' ? rows() : rows)

  // Fixa as linhas no momento do clique, para que o diálogo
  // não mude se a seleção mudar por trás dele
  const takeSnapshot = () => {
    const current = getRows()
    if (!current.length) {
      toast.error('Nenhum item para exportar')
      return null
    }
    setSnapshot(current)
    return current
  }

  const open = (target: Dialogs) => {
    if (takeSnapshot()) setDialog(target)
  }

  const handleDownloadCsv = () => {
    const current = takeSnapshot()
    if (!current) return
    downloadBlob(buildCsvBlob(current), `${filename}.csv`)
  }

  const handleDownloadPdf = async () => {
    const current = takeSnapshot()
    if (!current) return
    const toastId = toast.loading('Gerando PDF...')
    try {
      downloadBlob(await buildPdfBlob(current, options), `${filename}.pdf`)
      toast.success('PDF baixado', { id: toastId })
    } catch (error) {
      console.error(error)
      toast.error('Não foi possível gerar o PDF', { id: toastId })
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size={size}
            disabled={disabled}
            className={cn('h-8 gap-1', className)}
          >
            <Share2 className="h-3.5 w-3.5" />
            {label}
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-56">
          <DropdownMenuLabel>Baixar</DropdownMenuLabel>
          <DropdownMenuItem onSelect={handleDownloadCsv} className="gap-2">
            <FileSpreadsheet className="h-4 w-4 text-muted-foreground" />
            Planilha (CSV)
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={handleDownloadPdf} className="gap-2">
            <FileText className="h-4 w-4 text-muted-foreground" />
            PDF
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => open('preview')} className="gap-2">
            <Eye className="h-4 w-4 text-muted-foreground" />
            Visualizar PDF
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuLabel>Compartilhar</DropdownMenuLabel>
          <DropdownMenuItem onSelect={() => open('email')} className="gap-2">
            <Mail className="h-4 w-4 text-muted-foreground" />
            Enviar por e-mail
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => open('whatsapp')} className="gap-2">
            <MessageCircle className="h-4 w-4 text-muted-foreground" />
            Enviar pelo WhatsApp
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <PdfPreviewDialog
        open={dialog === 'preview'}
        onOpenChange={(value) => !value && setDialog('none')}
        rows={snapshot}
        options={options}
      />
      <EmailDialog
        open={dialog === 'email'}
        onOpenChange={(value) => !value && setDialog('none')}
        rows={snapshot}
        options={options}
      />
      <WhatsAppDialog
        open={dialog === 'whatsapp'}
        onOpenChange={(value) => !value && setDialog('none')}
        rows={snapshot}
        options={options}
      />
    </>
  )
}

interface ExportDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  rows: ExportRow[]
  options: ExportDocumentOptions
}

function PdfPreviewDialog({
  open,
  onOpenChange,
  rows,
  options,
}: ExportDialogProps) {
  const [pdf, setPdf] = useState<{ blob: Blob; url: string } | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!open) return
    let url: string | null = null
    let cancelled = false
    setPdf(null)
    setFailed(false)
    buildPdfBlob(rows, options)
      .then((blob) => {
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setPdf({ blob, url })
      })
      .catch((error) => {
        console.error(error)
        if (!cancelled) setFailed(true)
      })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
    // options muda a cada render do pai; as linhas fixadas bastam
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, rows])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex h-[90vh] max-w-4xl flex-col gap-3">
        <DialogHeader>
          <DialogTitle>{options.title}</DialogTitle>
          <DialogDescription>
            Pré-visualização do PDF com {rows.length} item(ns)
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-hidden rounded-md border bg-muted">
          {pdf ? (
            <iframe
              src={pdf.url}
              title="Pré-visualização do PDF"
              className="h-full w-full"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
              {failed ? (
                'Não foi possível gerar o PDF'
              ) : (
                <Loader className="h-5 w-5 animate-spin" />
              )}
            </div>
          )}
        </div>
        <DialogFooter className="gap-2 sm:gap-0">
          <Button
            variant="outline"
            disabled={!pdf}
            onClick={() => pdf && window.open(pdf.url, '_blank')}
          >
            Abrir em nova aba
          </Button>
          <Button
            disabled={!pdf}
            onClick={() =>
              pdf && downloadBlob(pdf.blob, `${options.filename}.pdf`)
            }
            className="gap-1"
          >
            <Download className="h-4 w-4" /> Baixar PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

const splitEmails = (value: string) =>
  value
    .split(/[,;\s]+/)
    .map((email) => email.trim())
    .filter(Boolean)

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function EmailDialog({ open, onOpenChange, rows, options }: ExportDialogProps) {
  const { user } = useUser()
  const [to, setTo] = useState('')
  const [subject, setSubject] = useState(options.title)
  const [message, setMessage] = useState('')
  const [attachPdf, setAttachPdf] = useState(true)
  const [attachCsv, setAttachCsv] = useState(true)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!open) return
    setSubject(options.title)
    setTo((prev) => prev || user?.primaryEmailAddress?.emailAddress || '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const recipients = splitEmails(to)
  const invalid = recipients.filter((email) => !EMAIL_RE.test(email))
  const canSend =
    recipients.length > 0 &&
    recipients.length <= 5 &&
    invalid.length === 0 &&
    (attachPdf || attachCsv) &&
    !sending

  const handleSend = async () => {
    setSending(true)
    const toastId = toast.loading('Enviando e-mail...')
    try {
      const attachments = []
      if (attachPdf) {
        attachments.push({
          filename: `${options.filename}.pdf`,
          contentType: 'application/pdf' as const,
          contentBase64: await blobToBase64(await buildPdfBlob(rows, options)),
        })
      }
      if (attachCsv) {
        attachments.push({
          filename: `${options.filename}.csv`,
          contentType: 'text/csv' as const,
          contentBase64: await blobToBase64(buildCsvBlob(rows)),
        })
      }

      // a Vercel recusa corpos acima de 4,5 MB antes de chegar na API
      const totalSize = attachments.reduce(
        (acc, file) => acc + file.contentBase64.length,
        0,
      )
      if (totalSize > 4 * 1024 * 1024) {
        throw new Error(
          'Os anexos passam do limite de 3 MB. Exporte menos itens ou envie só o CSV.',
        )
      }

      const response = await fetch('/api/export/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: recipients,
          subject,
          message: message || undefined,
          attachments,
        }),
      })
      const body = await response.json().catch(() => ({}))
      if (!response.ok) {
        throw new Error(
          body.error ||
            (response.status === 413
              ? 'Os anexos ficaram grandes demais. Exporte menos itens.'
              : 'Falha ao enviar o e-mail'),
        )
      }

      toast.success(`E-mail enviado para ${recipients.join(', ')}`, {
        id: toastId,
      })
      setMessage('')
      onOpenChange(false)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Falha ao enviar o e-mail',
        { id: toastId },
      )
    } finally {
      setSending(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Enviar por e-mail</DialogTitle>
          <DialogDescription>
            {rows.length} item(ns) vão em anexo.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="export-email-to">Para</Label>
            <Input
              id="export-email-to"
              placeholder="nome@exemplo.com, outro@exemplo.com"
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
            <p
              className={cn(
                'text-xs text-muted-foreground',
                invalid.length > 0 && 'text-rose-500',
              )}
            >
              {invalid.length > 0
                ? `E-mail inválido: ${invalid.join(', ')}`
                : 'Até 5 destinatários, separados por vírgula.'}
            </p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="export-email-subject">Assunto</Label>
            <Input
              id="export-email-subject"
              value={subject}
              maxLength={150}
              onChange={(event) => setSubject(event.target.value)}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="export-email-message">Mensagem (opcional)</Label>
            <Textarea
              id="export-email-message"
              value={message}
              maxLength={2000}
              onChange={(event) => setMessage(event.target.value)}
            />
          </div>
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2">
              <Checkbox
                checked={attachPdf}
                onCheckedChange={(value) => setAttachPdf(value === true)}
              />
              Anexar PDF
            </label>
            <label className="flex items-center gap-2">
              <Checkbox
                checked={attachCsv}
                onCheckedChange={(value) => setAttachCsv(value === true)}
              />
              Anexar planilha (CSV)
            </label>
          </div>
        </div>
        <DialogFooter>
          <Button
            onClick={handleSend}
            disabled={!canSend || !subject.trim()}
            className="gap-1"
          >
            {sending ? (
              <Loader className="h-4 w-4 animate-spin" />
            ) : (
              <Mail className="h-4 w-4" />
            )}
            Enviar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function WhatsAppDialog({
  open,
  onOpenChange,
  rows,
  options,
}: ExportDialogProps) {
  const [phone, setPhone] = useState('')
  const [text, setText] = useState('')
  const [canShareFiles, setCanShareFiles] = useState(false)
  const [pdf, setPdf] = useState<Blob | null>(null)

  useEffect(() => {
    if (!open) return
    let cancelled = false
    setText(buildSummaryText(rows, options))
    const probe = new File([''], 'teste.pdf', { type: 'application/pdf' })
    setCanShareFiles(
      typeof navigator !== 'undefined' &&
        typeof navigator.canShare === 'function' &&
        navigator.canShare({ files: [probe] }),
    )
    // Gera o PDF já ao abrir: o navegador só deixa compartilhar
    // logo após o clique, sem esperar a geração do arquivo
    setPdf(null)
    buildPdfBlob(rows, options)
      .then((blob) => !cancelled && setPdf(blob))
      .catch((error) => console.error(error))
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, rows])

  const digits = phone.replace(/\D/g, '')
  const phoneInvalid = digits.length > 0 && digits.length < 10

  // No celular, o menu de compartilhar do sistema manda o PDF direto
  // para o WhatsApp (ou qualquer outro app)
  const handleShareFile = async () => {
    if (!pdf) return
    try {
      const file = new File([pdf], `${options.filename}.pdf`, {
        type: 'application/pdf',
      })
      await navigator.share({ files: [file], title: options.title, text })
      onOpenChange(false)
    } catch (error) {
      if ((error as Error)?.name !== 'AbortError') {
        console.error(error)
        toast.error('Não foi possível compartilhar o arquivo')
      }
    }
  }

  // O link do WhatsApp só leva texto; o PDF é baixado para anexar à mão
  const handleOpenWhatsApp = (withPdf: boolean) => {
    const number =
      digits.length === 10 || digits.length === 11 ? `55${digits}` : digits
    const url = `https://wa.me/${number}?text=${encodeURIComponent(text)}`
    window.open(url, '_blank', 'noopener,noreferrer')
    if (withPdf && pdf) downloadBlob(pdf, `${options.filename}.pdf`)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Enviar pelo WhatsApp</DialogTitle>
          <DialogDescription>
            {canShareFiles
              ? 'Compartilhe o PDF direto pelo WhatsApp ou envie um resumo em texto.'
              : 'O WhatsApp abre com o resumo em texto. Se quiser mandar o PDF, ele é baixado para você anexar na conversa.'}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="export-wa-phone">Número (opcional)</Label>
            <Input
              id="export-wa-phone"
              inputMode="tel"
              placeholder="(11) 91234-5678"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
            <p
              className={cn(
                'text-xs text-muted-foreground',
                phoneInvalid && 'text-rose-500',
              )}
            >
              {phoneInvalid
                ? 'Número incompleto: use DDD + número'
                : 'Em branco, você escolhe o contato no WhatsApp. Números sem código do país usam +55.'}
            </p>
          </div>
          <div className="space-y-1">
            <Label htmlFor="export-wa-text">Mensagem</Label>
            <Textarea
              id="export-wa-text"
              rows={8}
              value={text}
              onChange={(event) => setText(event.target.value)}
              className="font-mono text-xs"
            />
          </div>
        </div>
        <DialogFooter className="flex-col gap-2 sm:flex-row sm:gap-0">
          {canShareFiles && (
            <Button
              variant="outline"
              disabled={!pdf}
              onClick={handleShareFile}
              className="gap-1"
            >
              <Share2 className="h-4 w-4" /> Compartilhar PDF
            </Button>
          )}
          {!canShareFiles && (
            <Button
              variant="outline"
              disabled={!pdf || phoneInvalid}
              onClick={() => handleOpenWhatsApp(true)}
              className="gap-1"
            >
              <FileText className="h-4 w-4" /> Texto + baixar PDF
            </Button>
          )}
          <Button
            disabled={phoneInvalid || !text.trim()}
            onClick={() => handleOpenWhatsApp(false)}
            className="gap-1 bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <MessageCircle className="h-4 w-4" /> Abrir WhatsApp
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
