import React, { useEffect, useRef, useState } from 'react'
import { useAuth } from '../../../context/AuthContext'
import api from '../../../api/api'
import styles from './BankAccount.module.css'
import toast from 'react-hot-toast'
import { toastStyle } from '../../../utils/toastStyles'
import { showSuccessModal } from '../../../utils/successModal'
import BankSelectDropdown from '../../../components/BankFields/BankSelectDropdown'
import IfscLookupField from '../../../components/BankFields/IfscLookupField'
import {
  RazorpayPayoutConsent,
  RazorpayPayoutNotice,
} from '../../../components/BankFields/RazorpayPayoutNotice'
import { fetchSavedBankDetails } from '../../../utils/bankInfo'

const BankAccount = () => {
  const { userId } = useAuth()
  const [isEditing, setIsEditing] = useState(false)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [payoutConsent, setPayoutConsent] = useState(false)
  const [payoutConsentError, setPayoutConsentError] = useState('')
  const payoutConsentRef = useRef(null)

  const [formData, setFormData] = useState({
    bankName: '',
    accountHolderName: '',
    accountNumber: '',
    ifsc: '',
    address: '',
  })

  useEffect(() => {
    if (!userId) return

    let cancelled = false
    const fetchBankInfo = async () => {
      setLoading(true)
      try {
        const saved = await fetchSavedBankDetails(userId, {}, { strictServerOnly: true })
        if (cancelled) return
        setFormData({
          bankName: saved.bankName,
          accountHolderName: saved.accountHolderName,
          accountNumber: saved.accountNumber,
          ifsc: saved.bankIfsc,
          address: saved.bankAddress,
        })
      } catch (error) {
        console.error('Error fetching bank info', error)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchBankInfo()
    return () => {
      cancelled = true
    }
  }, [userId])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }))
  }

  const handleSave = async (e) => {
    e.preventDefault()
    if (!userId) {
      toast.error('User not logged in', { style: toastStyle })
      return
    }
    if (!payoutConsent) {
      const consentMsg =
        'Please confirm Razorpay payout authorization and accept the Terms & Privacy Policy.'
      setPayoutConsentError(consentMsg)
      payoutConsentRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      payoutConsentRef.current?.focus({ preventScroll: true })
      toast.error(consentMsg, { style: toastStyle })
      return
    }
    setPayoutConsentError('')

    setSaving(true)
    try {
      const payload = {
        user_id: userId,
        bankName: formData.bankName,
        account_holder_name: formData.accountHolderName,
        bankAccountNumber: formData.accountNumber,
        bankIFSCCode: formData.ifsc,
        bankAddress: formData.address,
        payout_consent_accepted: 'true',
        payout_consent_at: new Date().toISOString(),
      }

      const { data } = await api.post('/add-bank-info', payload)

      if (data?.code === 200 || data?.code === 201) {
        showSuccessModal(
          `${data?.message || 'Bank details updated successfully!'} Future campaign payouts to this account will be handled via Razorpay.`
        )

        setIsEditing(false)
      } else {
        toast.error(data?.message || 'Failed to update bank details', {
          duration: 3000,
          style: toastStyle,
        })
      }
    } catch (error) {
      console.error('Error updating bank info:', error)
      toast.error(error?.response?.data?.message || error.message || 'Failed to update bank details', {
        duration: 3000,
        style: toastStyle,
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={styles.bankContainer}>
      <div>
        <span></span>
        <button
          type="button"
          onClick={() => {
            setIsEditing((prev) => !prev)
            setPayoutConsent(false)
            setPayoutConsentError('')
          }}
        >
          {isEditing ? 'Cancel' : 'Change Bank Account'}
        </button>
      </div>

      <RazorpayPayoutNotice />

      <form onSubmit={handleSave}>
        <div>
          <label htmlFor="bank-name">Bank Name</label>
          <BankSelectDropdown
            id="bank-name"
            value={formData.bankName}
            onChange={(bankName) => setFormData((prev) => ({ ...prev, bankName }))}
            readOnly={!isEditing}
            placeholder="Select Bank Name"
          />
        </div>

        <div>
          <label htmlFor="account-holder-name">Bank Account Holder Name</label>
          <input
            id="account-holder-name"
            name="accountHolderName"
            type="text"
            placeholder="Enter Account Holder Name"
            value={formData.accountHolderName}
            onChange={handleChange}
            readOnly={!isEditing}
          />
        </div>

        <div>
          <label htmlFor="account-number">Bank Account Number</label>
          <input
            id="account-number"
            name="accountNumber"
            type="text"
            placeholder="Enter Account Number"
            value={formData.accountNumber}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                accountNumber: e.target.value.replace(/[^0-9]/g, ''),
              }))
            }
            readOnly={!isEditing}
          />
        </div>

        <div>
          <label htmlFor="bank-ifsc">Bank IFSC</label>
          <IfscLookupField
            id="bank-ifsc"
            name="ifsc"
            value={formData.ifsc}
            onChange={(ifsc) => setFormData((prev) => ({ ...prev, ifsc }))}
            onIfscResolved={(details) =>
              setFormData((prev) => ({
                ...prev,
                bankName: details.bank || prev.bankName,
                address: details.formattedAddress || prev.address,
              }))
            }
            readOnly={!isEditing}
            placeholder="Enter IFSC Code (e.g. HDFC0000053)"
          />
        </div>

        <div>
          <label htmlFor="bank-address">Bank Address</label>
          <input
            id="bank-address"
            name="address"
            type="text"
            placeholder="Enter Bank Branch Address"
            value={formData.address}
            onChange={handleChange}
            readOnly={!isEditing}
          />
        </div>

        {isEditing && (
          <>
            <RazorpayPayoutConsent
              checked={payoutConsent}
              onChange={(checked) => {
                setPayoutConsent(checked)
                if (checked && payoutConsentError) {
                  setPayoutConsentError('')
                }
              }}
              error={payoutConsentError}
              inputRef={payoutConsentRef}
              contextLabel="save these bank payout details"
            />
            <button type="submit" disabled={saving || loading}>
              {saving ? 'Updating...' : 'Update'}
            </button>
          </>
        )}
      </form>
    </div>
  )
}

export default BankAccount
