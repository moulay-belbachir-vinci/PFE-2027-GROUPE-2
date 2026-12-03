import { Link } from 'react-router'

// Liens communs à tous ; le menu selon le rôle viendra avec l'AuthContext (#7)
const NavBar = () => (
  <nav>
    <Link to="/">Accueil</Link> | <Link to="/horaires">Horaires</Link>
  </nav>
)

export default NavBar
