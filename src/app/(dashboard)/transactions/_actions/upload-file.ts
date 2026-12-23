import { getTranslations } from 'next-intl/server'
import 'server-only'
import { type Charge, PlanAccessError, refundCredits, spendCredits } from '@/lib/billing-access'
import { featureCredits } from '@/lib/plan-catalog'
import { scanReceiptImage } from '@/lib/scan-receipt-image'
import { MAX_UPLOAD_BYTES } from '@/lib/compress-image'

import { cloudinary } from '@/lib/cloudinary.config'
import { currentUser } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'

export type { ScannedReceiptItem } from '@/lib/scan-receipt-image'

export async function uploadToCloudinary(file: File) {
  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  return new Promise<{ url: string; resourceType: string }>(
    (resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            folder: 'receipts',
            resource_type: 'auto',
          },
          (error, result) => {
            if (error || !result) return reject(error)
            resolve({
              url: result.secure_url,
              resourceType: result.resource_type,
            })
          },
        )
        .end(buffer)
    },
  )
}

export async function uploadAndScanReceipt(
  formData: FormData,
  report: (message: string) => void,
) {
  const t = await getTranslations('UploadFileErrors')
  let charge: Charge | undefined
  try {
    // 1. Validação de Usuário
    const user = await currentUser()
    if (!user) redirect('/sign-in')

    const userDb = await prisma.user.findFirst({
      where: { clerkUserId: user.id },
    })
    if (!userDb) throw new Error('User not found')
    // ✅ Recupere o arquivo do FormData
    const file = formData.get('file') as File

    if (
      !(file instanceof File) ||
      !file.type.startsWith('image/') ||
      file.size > MAX_UPLOAD_BYTES
    )
      throw new Error(t('fileNotFound'))

    charge = await spendCredits(userDb.id, featureCredits.scan)
    const uploaded = await uploadToCloudinary(file)
    return {
      ...(await scanReceiptImage(uploaded.url, report, userDb.id)),
      url: uploaded.url,
    }
  } catch (error) {
    if (error instanceof PlanAccessError) throw error
    await refundCredits(charge)
    console.error('uploadAndScanReceipt error:', error)
    throw new Error(t('couldntProcessTheReceipt'))
  }
}
