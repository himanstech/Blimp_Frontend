import React, { useRef, useState } from "react";
import toast from "react-hot-toast";
import api from "../../api/api";
import { toastStyle } from "../../utils/toastStyles";
import {
  formatPayoutSuccessMessage,
  showSuccessModal,
} from "../../utils/successModal";
import styles from "./CampaignWithdraw.module.css";

const CampaignWithdraw = ({
  campaign,
  inputIdPrefix = "campaign-withdraw",
  onWithdrawSuccess,
}) => {
  const [amountInput, setAmountInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const idempotencyKeyRef = useRef(null);

  const availablePaise = Math.max(
    0,
    Math.round(Number(campaign?.available_payout_balance || 0) * 100),
  );
  const availableBalance = availablePaise / 100;
  const formattedBalance = availableBalance.toFixed(2);
  const inputId = `${inputIdPrefix}-${campaign?.id}`;

  const handleWithdraw = async () => {
    const amountText = String(amountInput ?? "").trim();
    const amountMatch = amountText.match(/^(\d+)(?:\.(\d{1,2}))?$/);
    const amountPaise = amountMatch
      ? Number(amountMatch[1]) * 100 +
        Number((amountMatch[2] || "").padEnd(2, "0"))
      : 0;

    if (!amountMatch || amountPaise < 100) {
      toast.error("Enter a valid withdrawal amount of at least ₹1.00 (up to 2 decimal places).", {
        style: toastStyle,
      });
      return;
    }

    if (amountPaise > availablePaise) {
      toast.error("Amount exceeds the available campaign balance.", {
        style: toastStyle,
      });
      return;
    }

    const idempotencyKey = idempotencyKeyRef.current || crypto.randomUUID();
    idempotencyKeyRef.current = idempotencyKey;
    setIsSubmitting(true);

    try {
      const { data } = await api.post("/disburseDonation", {
        campaign_id: campaign.id,
        amount: amountText,
        idempotency_key: idempotencyKey,
      });

      if (data?.code === 202) {
        toast(data?.message || "Payout status is being confirmed.", {
          style: toastStyle,
        });
        return;
      }

      idempotencyKeyRef.current = null;
      showSuccessModal(formatPayoutSuccessMessage(data?.message));
      setAmountInput("");
      await onWithdrawSuccess?.();
    } catch (error) {
      const status = error?.response?.status;
      if (status >= 400 && status < 500) {
        idempotencyKeyRef.current = null;
      }
      toast.error(
        error?.response?.data?.message ||
          "Payout status could not be confirmed. Retry using the same request.",
        { style: toastStyle },
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className={styles.withdrawContainer}>
      <p>Available to withdraw: ₹{formattedBalance}</p>
      <div className={styles.withdrawAction}>
        <label htmlFor={inputId}>Amount (INR)</label>
        <input
          id={inputId}
          type="number"
          min="1"
          max={formattedBalance}
          step="0.01"
          value={amountInput}
          onChange={(event) => setAmountInput(event.target.value)}
          disabled={isSubmitting}
        />
        <button
          type="button"
          className={styles.withdrawBtn}
          onClick={handleWithdraw}
          disabled={isSubmitting || availableBalance < 1}
        >
          {isSubmitting ? "Submitting…" : "Withdraw"}
        </button>
      </div>
      <small>
        Disclaimer: Disbursement requests will be processed within 24 hours.
        Payouts are sent to the bank account saved for this campaign.
      </small>
    </div>
  );
};

export default CampaignWithdraw;
