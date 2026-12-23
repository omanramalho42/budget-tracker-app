import 'server-only'
import OpenAI, { toFile } from 'openai'
import { recordTranscriptionUsage } from '@/lib/ai-usage'
import type { ChatLanguage } from './languages'
import { audioFileName, cleanTranscript } from './audio'

const MODEL = 'gpt-transcribe'

// `languages` e `keywords` são deste modelo, mais novo que os tipos do SDK
type TranscribeParams =
  OpenAI.Audio.TranscriptionCreateParamsNonStreaming<'json'> & {
    languages: string[]
    keywords: string[]
  }

/** Transcreve o áudio. Devolve null se não houver fala. */
export async function transcribeAudio(
  audio: { type: string; bytes: Buffer },
  userId: string,
  language: ChatLanguage,
) {
  // sem novas tentativas aqui: quem repete é o Inngest, em outra execução
  const openai = new OpenAI({ timeout: 40_000, maxRetries: 0 })
  const params: TranscribeParams = {
    model: MODEL,
    file: await toFile(audio.bytes, audioFileName(audio.type), {
      type: audio.type,
    }),
    response_format: 'json',
    languages: [language],
    keywords: ['Budge', 'Pix'],
  }
  const result = await openai.audio.transcriptions.create(params)
  await recordTranscriptionUsage(userId, 'whatsapp_audio', MODEL, result.usage)
  return cleanTranscript(result.text)
}
