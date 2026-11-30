import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import uz from './uz.json'
import ru from './ru.json'
import type { Lang } from '@/shared/types'
import { setMoneyCurrency } from '@/shared/lib/date'

const STORAGE_KEY = 'fitcrm.lang'

function detectLang(): Lang {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved === 'uz' || saved === 'ru') return saved
  return 'uz'
}

i18n.use(initReactI18next).init({
  resources: {
    uz: { translation: uz },
    ru: { translation: ru },
  },
  lng: detectLang(),
  fallbackLng: 'uz',
  interpolation: { escapeValue: false },
  returnObjects: true,
})

setMoneyCurrency(detectLang())

i18n.on('languageChanged', (lang) => {
  document.documentElement.lang = lang
  setMoneyCurrency(lang)
})

export function setLang(lang: Lang) {
  localStorage.setItem(STORAGE_KEY, lang)
  i18n.changeLanguage(lang)
  document.documentElement.lang = lang
  setMoneyCurrency(lang)
}

export function currentLang(): Lang {
  return (i18n.language as Lang) ?? 'uz'
}

export default i18n
