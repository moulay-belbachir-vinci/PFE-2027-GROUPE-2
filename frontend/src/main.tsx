import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
import ActivitiesPages from './pages/ActivitiesPage.tsx';
import ScheduleEditRedirect from './components/ScheduleEditRedirect.tsx';
import LoginPage from './pages/LoginPage.tsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.tsx';
import RegisterPage from './pages/RegisterPage.tsx';
import VerifyEmailPage from './pages/VerifyEmailPage.tsx';
import DesignPage from './pages/DesignPage.tsx';
import ProtectedRoute from './components/ProtectedRoute.tsx';
import ClientSpacePage from './pages/ClientSpacePage.tsx';
import SubscriptionDeferralPage from './pages/SubscriptionDeferralPage.tsx';
import StudentSpacePage from './pages/StudentSpacePage.tsx';
import AdminDashboardPage from './pages/AdminDashboardPage.tsx';
import PlanningPages from './pages/PlanningPages.tsx';
import AdminUsersPage from './pages/AdminUsersPage.tsx';
import ClientsPage from './pages/ClientsPage.tsx';
import ClosurePage from './pages/ClosurePage.tsx';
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
import AdminDeferralsPage from './pages/AdminDeferralsPage.tsx';
import AdminPricingPage from './pages/AdminPricingPage.tsx';
import ProfilePage from './pages/ProfilePage.tsx';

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
        path: "inscription",
        element: <RegisterPage />,
      },
      {
        // lien reçu par e-mail : /confirmer-email?token=...
        path: "confirmer-email",
        element: <VerifyEmailPage />,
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
        // profil : tout utilisateur connecté (ProtectedRoute vaut `client` minimum par défaut)
        path: "profil",
        element: <ProtectedRoute><ProfilePage /></ProtectedRoute>,
      },
      {
        path: "espace",
        element: <ProtectedRoute roles={['client']}><ClientSpacePage /></ProtectedRoute>,
      },
      {
        path: "report-abonnement",
        element: <ProtectedRoute roles={['client']}><SubscriptionDeferralPage /></ProtectedRoute>,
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
        path: "admin/reports",
        element: <ProtectedRoute minRole="admin"><AdminDeferralsPage /></ProtectedRoute>,
      },
            {
        path: "admin/tarifs",
        element: <ProtectedRoute minRole="admin"><AdminPricingPage /></ProtectedRoute>,
      },
      {
        // ancienne page de génération : le formulaire est maintenant une popup du planning
        path: "planning/generate",
        element: <Navigate to="/planning?generer" replace />,
      },
      {
        // ancienne page d'ajout de fermeture : le formulaire est maintenant une popup de la page des fermetures
        path: "closure/create",
        element: <Navigate to="/closure?fermeture" replace />,
      },
      {
        // ancienne page d'ajout de créneau : le formulaire est maintenant une popup de la page Activités
        path: "schedule/create",
        element: <Navigate to="/activities?creneau" replace />,
      },
      {
        // ancienne page de modification : le formulaire est maintenant une popup de la page Activités
        path: "schedule/edit/:id",
        element: <ScheduleEditRedirect />,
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
