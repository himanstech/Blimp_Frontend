import api from "../api/api";

export const BANK_STORAGE_KEYS = [
  "bankName",
  "bankAddress",
  "accountHolderName",
  "accountNumber",
  "bankIfsc",
  "bankDraftUserId",
];

/**
 * Remove campaign/bank draft keys from localStorage so switching accounts
 * or creating a new user never leaks another user's bank details.
 */
export const clearSavedBankStorage = () => {
  BANK_STORAGE_KEYS.forEach((key) => localStorage.removeItem(key));
};

export const setSavedBankDraftField = (key, value, userId) => {
  localStorage.setItem(key, JSON.stringify(value));
  if (userId) {
    localStorage.setItem("bankDraftUserId", String(userId));
  }
};

/**
 * Fetch saved beneficiary bank details for the logged-in user and normalize
 * field names, returning empty strings when no server record exists.
 */
export const fetchSavedBankDetails = async (
  userId,
  fallbackUser = {},
  { strictServerOnly = false } = {}
) => {
  let account = strictServerOnly ? {} : { ...(fallbackUser || {}) };
  if (userId) {
    try {
      const { data } = await api.post("/bank-info", { user_id: userId });
      if (data?.data && typeof data.data === "object") {
        account = { ...account, ...data.data };
      } else if (strictServerOnly) {
        account = {};
      }
    } catch {
      if (strictServerOnly) account = {};
    }
  }

  return {
    bankName: String(account.bank_name || account.bankName || "").trim(),
    bankAddress: String(account.bank_address || account.bankAddress || "").trim(),
    accountHolderName: String(
      account.account_holder_name ||
        account.bank_account_name ||
        account.accountHolderName ||
        (strictServerOnly ? "" : fallbackUser?.fullname || "")
    ).trim(),
    accountNumber: String(
      account.account_number ||
        account.bank_account_number ||
        account.accountNumber ||
        ""
    ).trim(),
    bankIfsc: String(
      account.bank_ifsc || account.ifsc_code || account.ifsc || ""
    ).trim(),
  };
};
