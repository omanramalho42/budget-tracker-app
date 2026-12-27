/** Um item aprovado, pronto para ser pago. */
export type PayableItem = {
  paymentMethod: 'PIX' | 'CREDIT_CARD' | 'LINK' | null
  paymentPayload: string | null
  productUrl: string | null
}

/** O que a pessoa usa para concluir o pagamento. */
export type PaymentStep =
  | { kind: 'pix'; code: string }
  | { kind: 'link'; url: string }
  | { kind: 'none' }

/**
 * Como um item aprovado é pago. Na Fase 1 o app não move dinheiro: devolve o que
 * a pessoa abre no banco ou na loja. Um BaaS (Fase 2) entra aqui, sem mudar o
 * serviço de compras.
 */
export interface PaymentExecutionAdapter {
  prepare(item: PayableItem): PaymentStep
}

const webUrl = (value: string | null) =>
  value && /^https?:\/\//i.test(value) ? value : null

export const manualPayment: PaymentExecutionAdapter = {
  prepare({ paymentMethod, paymentPayload, productUrl }) {
    if (paymentMethod === 'PIX' && paymentPayload)
      return { kind: 'pix', code: paymentPayload }
    const url = webUrl(paymentPayload) ?? webUrl(productUrl)
    return url ? { kind: 'link', url } : { kind: 'none' }
  },
}
