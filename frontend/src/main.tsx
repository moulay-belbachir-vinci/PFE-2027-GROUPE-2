import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import './index.css'
import App from './App.tsx'
import DesignPage from './pages/DesignPage.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />} />
        {/* Vitrine des composants Kineline */}
        <Route path="/design" element={<DesignPage />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>,
)
