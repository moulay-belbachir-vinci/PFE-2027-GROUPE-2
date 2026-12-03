import { useHealth } from '../hooks/useHealth'

const HomePage = () => {
  const { health, error } = useHealth()

  return (
    <>
      <h2>État de la connexion</h2>
      {error && <p>{error}</p>}
      {!error && <p>{health ? `API : ${health.api} · Base de données : ${health.db}` : 'Connexion à l’API…'}</p>}
    </>
  )
}

export default HomePage
