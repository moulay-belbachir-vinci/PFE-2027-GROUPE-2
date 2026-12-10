import { Button } from '../components/kineline'

interface PaymentResultPageProps {
  /** true : retour de Stripe après un paiement réussi ; false : le client a annulé sur la page Stripe */
  success: boolean
}

// Retour de Stripe (/payment/success et /payment/cancel).
// Stripe redirige le navigateur en même temps qu'il prévient le backend (webhook) :
// l'abonnement peut mettre quelques secondes à apparaître, on ne promet donc pas qu'il est déjà là.
const PaymentResultPage = ({ success }: PaymentResultPageProps) => (
  <main className="mx-auto flex max-w-kl flex-col gap-6 px-6 py-16">
    {success ? (
      <>
        <h1 className="m-0 text-4xl">Paiement reçu, merci !</h1>
        <p className="m-0">Votre achat est en cours d’enregistrement : il apparaîtra dans quelques instants.</p>
        <div>
          <Button to="/mes-abonnements" arrow>
            Mes abonnements
          </Button>
        </div>
      </>
    ) : (
      <>
        <h1 className="m-0 text-4xl">Paiement annulé</h1>
        <p className="m-0">Aucun montant n’a été débité. Vous pouvez réessayer quand vous voulez.</p>
        <div>
          <Button to="/abonnements" arrow>
            Retour aux abonnements
          </Button>
        </div>
      </>
    )}
  </main>
)

export default PaymentResultPage