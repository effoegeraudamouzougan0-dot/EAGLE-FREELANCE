"use client";

import { useEffect, useState } from "react";

type PublicContractActionsProps = {
  token: string;
  contractStatus: string;
  latestPaymentStatus: string | null;
  initialPaidTotal: number;
  totalAmount: number;
  depositAmount: number;
  returningFromPayment: boolean;
  expired: boolean;
};

type ApiResult = {
  error?: string;
  status?: string;
  checkoutUrl?: string;
  paidTotal?: number;
};

export function PublicContractActions({
  token,
  contractStatus: initialContractStatus,
  latestPaymentStatus,
  initialPaidTotal,
  totalAmount,
  depositAmount,
  returningFromPayment,
  expired,
}: PublicContractActionsProps) {
  const [contractStatus, setContractStatus] = useState(initialContractStatus);
  const [paymentStatus, setPaymentStatus] = useState(latestPaymentStatus);
  const [paidTotal, setPaidTotal] = useState(initialPaidTotal);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function checkPayment(showPendingMessage: boolean) {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/saspay/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const result = (await response.json()) as ApiResult;
      if (!response.ok) {
        setMessage(result.error ?? "Impossible de vérifier le paiement.");
        return;
      }

      setPaymentStatus(result.status ?? "pending");
      if (result.status === "paid") {
        if (typeof result.paidTotal === "number") setPaidTotal(result.paidTotal);
        setMessage("Paiement confirmé par SasPay et enregistré.");
      } else if (result.status === "pending" && showPendingMessage) {
        setMessage(
          "Le paiement est toujours en attente chez SasPay. Vous pouvez vérifier de nouveau dans un instant.",
        );
      } else if (result.status === "failed" || result.status === "cancelled") {
        setMessage("Ce paiement n’a pas abouti. Vous pouvez relancer un paiement.");
      }
    } catch {
      setMessage("Connexion impossible. Réessayez la vérification dans un instant.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (returningFromPayment && latestPaymentStatus === "pending") {
      void checkPayment(false);
    }
    // Vérification unique au retour de SasPay ; l’utilisateur peut relancer manuellement.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [returningFromPayment, latestPaymentStatus, token]);

  async function acceptContract() {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(
        `/api/contracts/${encodeURIComponent(token)}/validate`,
        { method: "POST" },
      );
      const result = (await response.json()) as ApiResult;
      if (!response.ok) {
        setMessage(result.error ?? "Impossible d’accepter ce contrat.");
        return;
      }
      setContractStatus(result.status ?? "validated");
      setMessage("Contrat accepté. Vous pouvez maintenant payer l’acompte.");
    } catch {
      setMessage("Connexion impossible. Réessayez d’accepter le contrat.");
    } finally {
      setBusy(false);
    }
  }

  async function startCheckout(paymentType: "deposit" | "balance") {
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/saspay/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, paymentType }),
      });
      const result = (await response.json()) as ApiResult;
      if (!response.ok || !result.checkoutUrl) {
        setMessage(result.error ?? "SasPay n’a pas renvoyé de lien de paiement.");
        return;
      }
      window.location.assign(result.checkoutUrl);
    } catch {
      setMessage("Connexion impossible. Réessayez de préparer le paiement.");
    } finally {
      setBusy(false);
    }
  }

  if (expired) {
    return <p className="public-contract-state" role="status">Ce contrat a expiré.</p>;
  }

  return (
    <div className="public-contract-actions">
      {contractStatus === "sent" && (
        <button
          className="settings-save-button"
          disabled={busy}
          onClick={acceptContract}
          type="button"
        >
          {busy ? "Enregistrement…" : "J’accepte le contrat"}
        </button>
      )}

      {contractStatus === "validated" && paidTotal < totalAmount && (
        <button
          className="settings-save-button"
          disabled={busy}
          onClick={() =>
            void startCheckout(paidTotal < depositAmount ? "deposit" : "balance")
          }
          type="button"
        >
          {busy
            ? "Préparation du paiement…"
            : paymentStatus === "pending"
              ? "Reprendre le paiement SasPay"
              : paidTotal < depositAmount
                ? `Payer l’acompte (${depositAmount.toLocaleString("fr-FR")} FCFA)`
                : `Régler le solde (${(totalAmount - paidTotal).toLocaleString("fr-FR")} FCFA)`}
        </button>
      )}

      {paymentStatus === "pending" && (
        <button
          className="public-contract-secondary-button"
          disabled={busy}
          onClick={() => void checkPayment(true)}
          type="button"
        >
          Vérifier le paiement
        </button>
      )}

      {paidTotal > 0 && (
        <p className="public-contract-state" role="status">
          Payé : {paidTotal.toLocaleString("fr-FR")} FCFA sur {totalAmount.toLocaleString("fr-FR")} FCFA.
        </p>
      )}

      {message && (
        <p
          aria-live="polite"
          className="public-contract-message"
          role={message.includes("impossible") || message.includes("n’a pas") ? "alert" : "status"}
        >
          {message}
        </p>
      )}
    </div>
  );
}
