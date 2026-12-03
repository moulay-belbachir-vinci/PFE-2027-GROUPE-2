import HoraireTable from '../components/HoraireTable'
import { useHoraires } from '../hooks/useHoraires'

const HorairesPage = () => {
  const { horaires, loading, error } = useHoraires()

  return (
    <>
      <h2>Horaires disponibles</h2>
      {loading && <p>Chargement des horaires…</p>}
      {error && <p>{error}</p>}
      {!loading && !error && <HoraireTable horaires={horaires} />}
    </>
  )
}

export default HorairesPage
