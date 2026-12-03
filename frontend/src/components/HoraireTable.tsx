import type { Horaire } from '../models/Horaire'

interface HoraireTableProps {
  horaires: Horaire[]
}

// index = jour_semaine (1 = lundi)
const JOURS = ['', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche']

const HoraireTable = ({ horaires }: HoraireTableProps) => (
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
          <td>{JOURS[horaire.jour_semaine]}</td>
          <td>{horaire.heure_debut.slice(0, 5)}</td>
          <td>{horaire.heure_fin.slice(0, 5)}</td>
          <td>{horaire.active ? 'Actif' : 'Inactif'}</td>
        </tr>
      ))}
    </tbody>
  </table>
)

export default HoraireTable
