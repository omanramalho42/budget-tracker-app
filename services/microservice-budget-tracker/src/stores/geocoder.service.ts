import { Injectable } from '@nestjs/common'
import { setTimeout as sleep } from 'node:timers/promises'
import type { Company } from '../generated/prisma/client.js'
import type { Point } from './geo.js'

// a política do Nominatim pede no máximo uma consulta por segundo
export const GEOCODER_PAUSE_MS = 1_100

type Address = Pick<
  Company,
  'street' | 'number' | 'city' | 'state' | 'postalCode'
>

/** Posição de uma loja pelo endereço público, no Nominatim (OpenStreetMap). */
@Injectable()
export class GeocoderService {
  /**
   * null se não achar. Lança erro se o serviço falhar, para tentar outra hora.
   * Não respeita sozinho o ritmo entre lojas: isso é do StoresService.
   */
  async locate(address: Address): Promise<Point | null> {
    if (address.street && address.city) {
      const point = await this.query({
        street: [address.number, address.street].filter(Boolean).join(' '),
        city: address.city,
        ...(address.state && { state: address.state }),
      })
      if (point) return point
      await sleep(GEOCODER_PAUSE_MS)
    }
    // o nome da rua pode ter outra grafia no mapa; o CEP indica a região dela
    return address.postalCode
      ? this.query({ postalcode: address.postalCode })
      : null
  }

  private async query(params: Record<string, string>): Promise<Point | null> {
    const url = new URL('https://nominatim.openstreetmap.org/search')
    url.search = new URLSearchParams({
      ...params,
      country: 'Brasil',
      format: 'jsonv2',
      limit: '1',
    }).toString()
    const response = await fetch(url, {
      headers: {
        'User-Agent': process.env.GEOCODER_USER_AGENT || 'store-geocoder/1.0',
      },
      signal: AbortSignal.timeout(6_000),
    })
    if (!response.ok) {
      await response.body?.cancel()
      throw new Error(`Geocodificação respondeu ${response.status}`)
    }
    const [place] = (await response.json()) as { lat: string; lon: string }[]
    const point = place && { lat: Number(place.lat), lng: Number(place.lon) }
    return point && Number.isFinite(point.lat) && Number.isFinite(point.lng)
      ? point
      : null
  }
}
