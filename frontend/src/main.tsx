import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

import { createBrowserRouter, RouterProvider } from "react-router-dom";
import ActivitiesPages from './pages/ActivitiesPage.tsx';
import LoginPage from './pages/LoginPage.tsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.tsx';
import DesignPage from './pages/DesignPage.tsx';
import ProtectedRoute from './components/ProtectedRoute.tsx';
import ClientSpacePage from './pages/ClientSpacePage.tsx';
import StudentSpacePage from './pages/StudentSpacePage.tsx';
import AdminDashboardPage from './pages/AdminDashboardPage.tsx';
import PlanningPages from './pages/PlanningPages.tsx';
import AdminUsersPage from './pages/AdminUsersPage.tsx';
import ClientsPage from './pages/ClientsPage.tsx';
import GeneratePage from './pages/GeneratePage.tsx';
import ClosurePage from './pages/ClosurePage.tsx';
import ClosureCreatePage from './pages/ClosureCreatePage.tsx';
import ScheduleCreatePage from './pages/ScheduleCreatePage.tsx';
import ScheduleEditPage from './pages/ScheduleEditPage.tsx';
import ClosureEditPage from './pages/ClosureEditPage.tsx';
import HomePage from './pages/HomePage.tsx';
import MySessionsPage from './pages/MySessionsPage.tsx';
import BookSessionPage from './pages/BookSessionPage.tsx';
import AdminSessionPage from './pages/AdminSessionPage.tsx';
import BuySubscriptionPage from './pages/BuySubscriptionPage.tsx';
import PaymentResultPage from './pages/PaymentResultPage.tsx';
import MySubscriptionsPage from './pages/MySubscriptionsPage.tsx';
import ClientDetailPage from './pages/ClientDetailPage.tsx';
import NotFoundPage from './pages/NotFoundPage.tsx';
import AdminCertificatesPage from './pages/AdminCertificatesPage.tsx';
import AdminPricingPage from './pages/AdminPricingPage.tsx';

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
        path: "closure",
        element: <ClosurePage />,
      },
      {
        path: "login",
        element: <LoginPage />,
      },
      {
        path: "mot-de-passe-oublie",
        element: <ForgotPasswordPage />,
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
        path: "seances/:sessionId",
        element: <ProtectedRoute minRole="student"><AdminSessionPage /></ProtectedRoute>,
      },
      {
        path: "admin/certificats",
        element: <ProtectedRoute minRole="admin"><AdminCertificatesPage /></ProtectedRoute>,
      },
            {
        path: "admin/tarifs",
        element: <ProtectedRoute minRole="admin"><AdminPricingPage /></ProtectedRoute>,
      },
      {
        path: "planning/generate",
        element: <ProtectedRoute minRole="admin"><GeneratePage /></ProtectedRoute>,
      },
      {
        path: "closure/create",
        element: <ProtectedRoute minRole="admin"><ClosureCreatePage /></ProtectedRoute>,
      },
      {
        path: "schedule/create",
        element: <ProtectedRoute minRole="admin"><ScheduleCreatePage /></ProtectedRoute>,
      },
      {
        path: "schedule/edit/:id",
        element: <ProtectedRoute minRole="admin"><ScheduleEditPage /></ProtectedRoute>,
      },
      {
        path: "closure/edit/:id",
        element: <ProtectedRoute minRole="admin"><ClosureEditPage /></ProtectedRoute>,
      },
      // Toute autre URL : page 404, avec le header (enfant de <App />)
      {
        path: "*",
        element: <NotFoundPage />,
      }

    ],
  },
]);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
