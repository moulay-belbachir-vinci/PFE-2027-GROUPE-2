import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

import { createBrowserRouter, RouterProvider } from "react-router-dom";
import ActivitiesPages from './pages/ActivitiesPage.tsx';
import LoginPage from './pages/LoginPage.tsx';
import DesignPage from './pages/DesignPage.tsx';
import ProtectedRoute from './components/ProtectedRoute.tsx';
import ClientSpacePage from './pages/ClientSpacePage.tsx';
import StudentSpacePage from './pages/StudentSpacePage.tsx';
import AdminDashboardPage from './pages/AdminDashboardPage.tsx';
import PlanningPages from './pages/PlanningPages.tsx';
import AdminUsersPage from './pages/AdminUsersPage.tsx';
import ClientsPage from './pages/ClientsPage.tsx';
import GeneratePage from './pages/GeneratePage.tsx';
import HomePage from './pages/HomePage.tsx';
import MySessionsPage from './pages/MySessionsPage.tsx';
import BookSessionPage from './pages/BookSessionPage.tsx';
import AdminSessionPage from './pages/AdminSessionPage.tsx';
import BuySubscriptionPage from './pages/BuySubscriptionPage.tsx';
import PaymentResultPage from './pages/PaymentResultPage.tsx';
import MySubscriptionsPage from './pages/MySubscriptionsPage.tsx';
import ClientDetailPage from './pages/ClientDetailPage.tsx';

const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    children: [
      // Accueil vitrine : visible par tous, connecté ou non (pas de redirection vers la plateforme)
      {
        index: true,
        element: <HomePage />,
      },
      {
        path: "activities",
        element: <ActivitiesPages />,
      },
      {
        path: "planning",
        element: <PlanningPages />,
      },
      {
        path: "login",
        element: <LoginPage />,
      },
      {
        path: "design",
        element: <DesignPage />
      },
      // Espaces protégés : connexion obligatoire, puis rôle.
      // L'espace client est réservé aux clients ; le personnel suit la hiérarchie student < admin.
      {
        path: "espace",
        element: <ProtectedRoute roles={['client']}><ClientSpacePage /></ProtectedRoute>,
      },
      {
        path: "mes-seances",
        element: <ProtectedRoute roles={['client']}><MySessionsPage /></ProtectedRoute>,
      },
      {
        path: "planning/:sessionId/reserver",
        element: <ProtectedRoute roles={['client']}><BookSessionPage /></ProtectedRoute>,
      },
      {
        path: "abonnements",
        element: <ProtectedRoute roles={['client']}><BuySubscriptionPage /></ProtectedRoute>,
      },
      // Retours de Stripe après un paiement (abonnement ou séance à l'unité)
      {
        path: "payment/success",
        element: <ProtectedRoute roles={['client']}><PaymentResultPage success /></ProtectedRoute>,
      },
      {
        path: "payment/cancel",
        element: <ProtectedRoute roles={['client']}><PaymentResultPage success={false} /></ProtectedRoute>,
      },
      {
        path: "mes-abonnements",
         element: <ProtectedRoute roles={['client']}><MySubscriptionsPage /></ProtectedRoute>,
      },
      {
        path: "clients/:clientId",
        element: <ProtectedRoute minRole="student"><ClientDetailPage /></ProtectedRoute>,
      },
      {
        path: "etudiant",
        element: <ProtectedRoute minRole="student"><StudentSpacePage /></ProtectedRoute>,
      },
      {
        path: "clients",
        element: <ProtectedRoute minRole="student"><ClientsPage /></ProtectedRoute>,
      },
      {
        path: "admin",
        element: <ProtectedRoute minRole="admin"><AdminDashboardPage /></ProtectedRoute>,
      },
      {
        path: "admin/utilisateurs",
        element: <ProtectedRoute minRole="admin"><AdminUsersPage /></ProtectedRoute>,
      },
      {
        path: "admin/seances/:sessionId",
        element: <ProtectedRoute minRole="admin"><AdminSessionPage /></ProtectedRoute>,
      },
      {
        path: "planning/generate",
        element: <ProtectedRoute minRole="admin"><GeneratePage /></ProtectedRoute>,
      }
    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
