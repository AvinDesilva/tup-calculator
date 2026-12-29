import { StrictMode } from 'react'
import React from 'react'
import ReactDOM from 'react-dom'
import { createRoot } from 'react-dom/client'
import '@fontsource/press-start-2p/400.css'
import '@fontsource/silkscreen/400.css'
import '@fontsource/vt323/400.css'
import './styles/base.css'
import './styles/machine.css'
import './styles/parts.css'
import App from './App.tsx'
import { AuthProvider } from './contexts/AuthContext.tsx'
import { installPressFeel } from './lib/pressFeel.ts'
import { fetchLazyParts } from './lazyParts.ts'

if (import.meta.env.DEV) {
  import('@axe-core/react').then((axe) => {
    axe.default(React, ReactDOM, 1000)
  })
}

installPressFeel(document)

if (document.readyState === 'complete') fetchLazyParts()
else window.addEventListener('load', fetchLazyParts, { once: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>,
)
