'use client'

import { useEffect, useRef, useState } from 'react'

import { MAX_AUDIO_SECONDS } from '@/lib/assistant/config'

export type RecorderProblem =
  | 'microphoneBlocked'
  | 'noMicrophone'
  | 'recordingFailed'

// o primeiro que o navegador souber gravar; todos são aceitos na transcrição
const TYPES = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus']

type Recording = {
  recorder: MediaRecorder
  /** O áudio inteiro, quando a gravação terminar. */
  audio: Promise<Blob>
}

/** Grava uma mensagem de voz, até MAX_AUDIO_SECONDS. */
export function useAudioRecorder(
  onProblem: (problem: RecorderProblem) => void,
) {
  const [recording, setRecording] = useState(false)
  const [seconds, setSeconds] = useState(0)
  const current = useRef<Recording | null>(null)
  const opening = useRef(false)
  const mounted = useRef(false)

  const release = () => {
    const { recorder } = current.current ?? {}
    current.current = null
    if (recorder && recorder.state !== 'inactive') recorder.stop()
  }

  // sair da conversa desliga o microfone
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      release()
    }
  }, [])

  useEffect(() => {
    if (!recording) return
    const startedAt = Date.now()
    const timer = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - startedAt) / 1000)
      setSeconds(Math.min(elapsed, MAX_AUDIO_SECONDS))
      if (elapsed < MAX_AUDIO_SECONDS) return
      // no limite ele para de gravar e espera a pessoa enviar ou descartar
      window.clearInterval(timer)
      const recorder = current.current?.recorder
      if (recorder?.state === 'recording') recorder.stop()
    }, 250)
    return () => window.clearInterval(timer)
  }, [recording])

  const start = async () => {
    if (opening.current || current.current) return
    opening.current = true
    let microphone: MediaStream | undefined
    try {
      if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined')
        throw new DOMException('', 'NotFoundError')
      microphone = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      })
      const tracks = microphone.getTracks()
      // saiu da conversa enquanto o microfone abria: não pode ficar ligado
      if (!mounted.current) {
        tracks.forEach((track) => track.stop())
        return
      }
      const recorder = new MediaRecorder(microphone, {
        mimeType: TYPES.find((type) => MediaRecorder.isTypeSupported(type)),
        // voz não precisa de mais, e o envio fica leve no celular
        audioBitsPerSecond: 32_000,
      })
      const parts: Blob[] = []
      const audio = new Promise<Blob>((resolve) => {
        recorder.ondataavailable = ({ data }) => parts.push(data)
        recorder.onstop = () => {
          tracks.forEach((track) => track.stop())
          resolve(new Blob(parts, { type: recorder.mimeType }))
        }
      })
      recorder.start()
      current.current = { recorder, audio }
      setSeconds(0)
      setRecording(true)
    } catch (error) {
      microphone?.getTracks().forEach((track) => track.stop())
      if (!mounted.current) return
      const name = error instanceof DOMException ? error.name : ''
      onProblem(
        name === 'NotAllowedError'
          ? 'microphoneBlocked'
          : name === 'NotFoundError'
            ? 'noMicrophone'
            : 'recordingFailed',
      )
    } finally {
      opening.current = false
    }
  }

  const cancel = () => {
    release()
    setRecording(false)
  }

  /** Termina a gravação e devolve o áudio, ou null se não houver um. */
  const finish = async () => {
    const audio = current.current?.audio
    if (!audio) return null
    release()
    setRecording(false)
    const blob = await audio
    return blob.size ? blob : null
  }

  return { recording, seconds, start, cancel, finish }
}
