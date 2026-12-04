import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

import { createBrowserRouter, RouterProvider } from "react-router-dom";
import ActivitiesPages from './pages/ActivitiesPage.tsx';

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    children: [

      {
        path: "activities",
        element: <ActivitiesPages />,
      }
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
