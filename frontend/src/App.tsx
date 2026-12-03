import { BrowserRouter, Route, Routes } from 'react-router'
import Layout from './components/Layout'
import DesignPage from './pages/DesignPage'
import HomePage from './pages/HomePage'
import HorairesPage from './pages/HorairesPage'
import NotFoundPage from './pages/NotFoundPage'

// Un seul <BrowserRouter> dans toute l'application : toutes les routes sont déclarées ici
const App = () => (
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="horaires" element={<HorairesPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      {/* Vitrine des composants Kineline : hors Layout, elle a son propre header et footer */}
      <Route path="/design" element={<DesignPage />} />
    </Routes>
  </BrowserRouter>
)

export default App
