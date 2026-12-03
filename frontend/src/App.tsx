import { useEffect, useState } from 'react'

interface Horaire {
  id: number
  activite_id: number
  jour_semaine: number
  heure_debut: string
  heure_fin: string
  active: boolean
}

function App() {
  const [status, setStatus] = useState('Connexion à l’API…')
  const [horaires, setHoraires] = useState<Horaire[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    // Vérifier la connexion à l'API et à PostgreSQL
    fetch('/api/health')
      .then((res) => {
        if (!res.ok) throw new Error('Erreur API')
        return res.json()
      })
      .then((data) => {
        setStatus(`API : ${data.api} · Base de données : ${data.db}`)
      })
      .catch(() => setStatus('API injoignable'))

    // Récupérer les horaires depuis PostgreSQL
    fetch('/api/horaires')
      .then((res) => {
        if (!res.ok) throw new Error('Impossible de récupérer les horaires')
        return res.json()
      })
      .then((data: Horaire[]) => {
        setHoraires(data)
      })
      .catch((err: Error) => setError(err.message))
  }, [])

  const jours = [
    '',
    'Lundi',
    'Mardi',
    'Mercredi',
    'Jeudi',
    'Vendredi',
    'Samedi',
    'Dimanche',
  ]

  return (
    <main style={{ padding: 32 }}>
      <h1>KineLine</h1>

      <h2>État de la connexion</h2>
      <p>{status}</p>

      <h2>Horaires disponibles</h2>

      {error && <p>{error}</p>}

      {horaires.length === 0 && !error ? (
        <p>Chargement des horaires…</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Activité ID</th>
              <th>Jour</th>
              <th>Début</th>
              <th>Fin</th>
              <th>Statut</th>
            </tr>
          </thead>

          <tbody>
            {horaires.map((horaire) => (
              <tr key={horaire.id}>
                <td>{horaire.activite_id}</td>
                <td>{jours[horaire.jour_semaine]}</td>
                <td>{horaire.heure_debut.slice(0, 5)}</td>
                <td>{horaire.heure_fin.slice(0, 5)}</td>
                <td>{horaire.active ? 'Actif' : 'Inactif'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </main>
  )
}

export default App