import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import './index.css'

// Uygulama çevrimdışı da açılsın diye service worker kaydı.
registerSW({ immediate: true })

// Tarayıcıdan, depolama dolsa bile bu sitenin verisini silmemesini iste.
void navigator.storage?.persist?.()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
