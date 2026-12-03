import { Outlet } from 'react-router'
import NavBar from './NavBar'

const Layout = () => (
  <>
    <header>
      <h1>KineLine</h1>
      <NavBar />
    </header>
    <main>
      <Outlet /> {/* la page de la route courante */}
    </main>
  </>
)

export default Layout
