import { Injectable } from '@nestjs/common'
import type { Company } from '../generated/prisma/client.js'
import type { Point } from './geo.js'

@Injectable()
export class GeocoderService {
  /**
   * Coordenadas do endereço público de uma loja, pelo Nominatim
   * (OpenStreetMap). null se não achar. Lança erro se o serviço falhar, para
   * tentar outra hora. A política deles pede no máximo 1 consulta por segundo:
   * quem controla o ritmo é o StoresService.
   */
  async locate(
    address: Pick<Company, 'street' | 'number' | 'city' | 'state'>,
  ): Promise<Point | null> {
    if (!address.street || !address.city) return null
    const url = new URL('https://nominatim.openstreetmap.org/search')
    url.search = new URLSearchParams({
      street: [address.number, address.street].filter(Boolean).join(' '),
      city: address.city,
      ...(address.state && { state: address.state }),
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
