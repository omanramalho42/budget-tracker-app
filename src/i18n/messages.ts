import type { Language } from './config'
import en from '../../messages/en.json'
import es from '../../messages/es.json'
import pt from '../../messages/pt.json'

export type Messages = typeof pt

// a tipagem garante que nenhum idioma fique sem uma chave do português
export const MESSAGES: Record<Language, Messages> = { pt, en, es }
