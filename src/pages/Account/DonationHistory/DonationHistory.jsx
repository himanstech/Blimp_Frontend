import React, { useCallback, useEffect, useRef, useState } from "react";
import styles from "./DonationHistory.module.css";
import ProgressBar from "../../../components/ProgressBar/ProgressBar";
import { useAuth } from "../../../context/AuthContext";
import { useNavigate } from "react-router-dom";
import api from "../../../api/api";
import { Skeleton } from "@mui/material";
import toast from "react-hot-toast";
import { toastStyle } from "../../../utils/toastStyles";
import {
  formatPayoutSuccessMessage,
  showSuccessModal,
} from "../../../utils/successModal";

const DonationHistory = () => {
  const { userId } = useAuth();

  const navigate = useNavigate();

  const [donationHistory, setDonationHistory] = useState({
    loading: false,
    error: null,
    data: {},
  });
  const [withdrawAmounts, setWithdrawAmounts] = useState({});
  const [withdrawingCampaignId, setWithdrawingCampaignId] = useState(null);
  const payoutKeys = useRef({});

  const fetchCampaignHistory = useCallback(async () => {
    setDonationHistory((prev) => ({ ...prev, loading: true, error: null }));
    try {
      const { data } = await api.post("/stopped-campaign-history", {
        userId,
      });
      if (data.code === 200) {
        setDonationHistory({ loading: false, error: null, data });
      } else {
        setDonationHistory({ loading: false, error: data.message, data: {} });
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        localStorage.removeItem("usersignin");
        localStorage.removeItem("userId");
        toast.error("Your session has expired. Please sign in again.", {
          style: toastStyle,
        });
        navigate("/login-signup");
        return;
      }
      setDonationHistory({
        loading: false,
        error: error?.response?.data?.message || error.message,
        data: {},
      });
    }
  }, [userId]);

  useEffect(() => {
    if (userId) {
      fetchCampaignHistory();
    }
  }, [userId, navigate]);

  const handleWithdraw = async (campaign) => {
    const amount = String(withdrawAmounts[campaign.id] ?? "").trim();
    const availablePaise = Math.max(
      0,
      Math.round(Number(campaign.available_payout_balance || 0) * 100),
    );
    const amountMatch = amount.match(/^(\d+)(?:\.(\d{1,2}))?$/);
    const amountPaise = amountMatch
      ? Number(amountMatch[1]) * 100 +
        Number((amountMatch[2] || "").padEnd(2, "0"))
      : 0;

    if (!amountMatch || amountPaise < 100) {
      toast.error(
        "Enter a valid withdrawal amount of at least ₹1.00 (up to 2 decimal places).",
        { style: toastStyle },
      );
      return;
    }
    if (amountPaise > availablePaise) {
      toast.error("Withdrawal amount exceeds the available campaign balance.", {
        style: toastStyle,
      });
      return;
    }

    const idempotencyKey =
      payoutKeys.current[campaign.id] || crypto.randomUUID();
    payoutKeys.current[campaign.id] = idempotencyKey;
    setWithdrawingCampaignId(campaign.id);
    try {
      const { data } = await api.post("/disburseDonation", {
        campaign_id: campaign.id,
        amount,
        idempotency_key: idempotencyKey,
      });
      if (data?.code === 202) {
        toast(data?.message || "Payout status is being confirmed.", {
          style: toastStyle,
        });
      } else {
        payoutKeys.current[campaign.id] = null;
        setWithdrawAmounts((previous) => ({ ...previous, [campaign.id]: "" }));
        showSuccessModal(formatPayoutSuccessMessage(data?.message));
        await fetchCampaignHistory();
      }
    } catch (error) {
      const status = error?.response?.status;
      if (status >= 400 && status < 500) {
        payoutKeys.current[campaign.id] = null;
      }
      toast.error(
        error?.response?.data?.message ||
          "Payout status could not be confirmed. Retry using the same request.",
        { style: toastStyle },
      );
    } finally {
      setWithdrawingCampaignId(null);
    }
  };

  return donationHistory?.loading ? (
    <>
      {[0, 1, 2].map((item) => {
        return (
          <Skeleton
            key={item}
            variant="rectangular"
            height={"25rem"}
            sx={{
              width: {
                xs: "100%", // mobile
                sm: "100%", // tablet
                md: "100%", // desktop
              },
              marginBottom: "2rem",
            }}
          />
        );
      })}
    </>
  ) : donationHistory?.data?.data?.length > 0 ? (
    <>
      {donationHistory?.data?.data?.map((item) => {
        return (
          <div className={styles.campaignCard} key={item.id}>
            <h2>{item?.campaign_name}</h2>

            <div className={styles.donationContainer}>
              <p>
                Published by: <b>{item?.name}</b>
              </p>

              <ProgressBar
                raisedAmount={item?.raisedAmount || 0}
                targetAmount={item?.target_amount || 0}
                percentageAchieved={item?.percentageAchieved || 0}
                donationCount={item?.donationInfo?.length || 0}
                currency={item?.country?.currency || ""}
                symbol={item?.country?.symbol || ""}
              />
            </div>

            <div className={styles.withdrawControls}>
              <p>
                Available balance: ₹
                {Number(item?.available_payout_balance || 0).toFixed(2)}
              </p>
              <div className={styles.withdrawAction}>
                <label htmlFor={`withdraw-${item.id}`}>Amount (INR)</label>
                <input
                  id={`withdraw-${item.id}`}
                  type="number"
                  min="1"
                  max={Number(item?.available_payout_balance || 0).toFixed(2)}
                  step="0.01"
                  value={withdrawAmounts[item.id] || ""}
                  onChange={(event) =>
                    setWithdrawAmounts((previous) => ({
                      ...previous,
                      [item.id]: event.target.value,
                    }))
                  }
                  disabled={withdrawingCampaignId === item.id}
                />
                <button
                  type="button"
                  onClick={() => handleWithdraw(item)}
                  disabled={
                    withdrawingCampaignId === item.id ||
                    Number(item?.available_payout_balance || 0) < 1
                  }
                >
                  {withdrawingCampaignId === item.id
                    ? "Submitting…"
                    : "Withdraw"}
                </button>
              </div>
              <small
                style={{
                  display: "block",
                  marginTop: "6px",
                  color: "#64748b",
                  fontSize: "0.85rem",
                }}
              >
                Disclaimer: Your disbursement request will be processed within
                24 hours.
              </small>
            </div>
          </div>
        );
      })}
    </>
  ) : (
    <div
      className={styles.noDonationHistory}
      style={{
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        height: "100%",
      }}
    >
      <div>
        <h1>No donation history</h1>
        <button
          onClick={() => {
            navigate("/start-campaign");
          }}
        >
          Start a campaign
        </button>
      </div>
    </div>
  );
};

export default DonationHistory;
