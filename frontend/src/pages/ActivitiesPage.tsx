

import { useOutletContext } from 'react-router'
import type { Context } from '../types/context';
import ActivityList from '../components/ActivityList';

const ActivitiesPages = () => {
  const {activities}:Context = useOutletContext();
  return (
    <ActivityList activities={activities}/>
  )
}

export default ActivitiesPages
