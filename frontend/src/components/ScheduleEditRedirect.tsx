import { Navigate, useParams } from "react-router-dom";

/**
 * Ancienne page de modification d'un créneau : /schedule/edit/:id -> /activities?modifier=:id,
 * qui ouvre la popup de modification sur la page Activités.
 */
const ScheduleEditRedirect = () => {
  const { id } = useParams();
  return <Navigate to={`/activities?modifier=${id ?? ""}`} replace />;
};

export default ScheduleEditRedirect;
