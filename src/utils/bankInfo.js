import api from "../api/api";

/**
 * Fetch saved beneficiary bank details for the logged-in user and normalize
 * field names for campaign forms, falling back cleanly to user profile fields.
 */
export const fetchSavedBankDetails = async (userId, fallbackUser = {}) => {
  let account = fallbackUser || {};
  if (userId) {
    try {
      const { data } = await api.post("/bank-info", { user_id: userId });
      if (data?.data && typeof data.data === "object") {
        account = { ...account, ...data.data };
      }
    } catch {
      // Keep fallbackUser fields if no saved bank record exists yet.
    }
  }

  return {
    bankName: String(account.bank_name || account.bankName || "").trim(),
    bankAddress: String(account.bank_address || account.bankAddress || "").trim(),
    accountHolderName: String(
      account.account_holder_name ||
        account.bank_account_name ||
        account.accountHolderName ||
        fallbackUser?.fullname ||
        ""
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
