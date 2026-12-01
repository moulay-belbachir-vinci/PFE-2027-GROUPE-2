import { useEffect, useState } from 'react'

// Appel relatif : en Docker c'est nginx qui relaie /api vers le backend,
// en dev c'est le proxy de Vite (vite.config.ts).
function App() {
  const [status, setStatus] = useState('Connexion à l’API…')

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json())
      .then((data) => setStatus(`API : ${data.api} · Base de données : ${data.db}`))
      .catch(() => setStatus('API injoignable (/api/health)'))
  }, [])

  return (
    <main style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 32 }}>
      <h1>Kineline</h1>
      <p>{status}</p>
    </main>
  )
}

export default App
