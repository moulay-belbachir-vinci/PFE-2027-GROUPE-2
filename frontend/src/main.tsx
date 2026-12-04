import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

import { createBrowserRouter, RouterProvider } from "react-router-dom";
import ActivitiesPages from './pages/ActivitiesPage.tsx';
import LoginPage from './pages/LoginPage.tsx';
import DesignPage from './pages/DesignPage.tsx';

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    children: [

      {
        path: "activities",
        element: <ActivitiesPages />,
      },
      {
        path: "login",
        element: <LoginPage />,
      },
      {
        path: "design",
        element: <DesignPage />
      }
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
