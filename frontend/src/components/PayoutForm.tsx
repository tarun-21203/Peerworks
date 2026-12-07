import { useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Typography,
} from '@mui/material';
import { apiErrorMessage } from '../lib/api';
import { LIMITS, firstError, maxLengthError, requiredError } from '../lib/validation';
import { payoutService } from '../services/payoutService';
import type { PayoutDetails } from '../types';

type PayoutFormProps = {
  open: boolean;
  existing: PayoutDetails | null;
  onClose: () => void;
  onSaved: (details: PayoutDetails) => void;
};

/** Set up (or update) the bank account a confirmed booking is paid out to (US-40). */
export default function PayoutForm({ open, existing, onClose, onSaved }: PayoutFormProps) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="payout-title">
      {/* A new form each time the dialog opens, so it always starts from the saved details. */}
      <PayoutFormContent key={open ? 'open' : 'closed'} existing={existing} onClose={onClose} onSaved={onSaved} />
    </Dialog>
  );
}

function PayoutFormContent({ existing, onClose, onSaved }: Omit<PayoutFormProps, 'open'>) {
  // Holder and bank are prefilled when updating; the account number is always re-entered, never shown back.
  const [accountHolderName, setAccountHolderName] = useState(existing?.accountHolderName ?? '');
  const [bankName, setBankName] = useState(existing?.bankName ?? '');
  const [accountNumber, setAccountNumber] = useState('');
  const [holderError, setHolderError] = useState('');
  const [bankError, setBankError] = useState('');
  const [accountError, setAccountError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saved, setSaved] = useState<PayoutDetails | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    let valid = true;
    const holderProblem = firstError(
      requiredError(accountHolderName, 'Enter the account holder name'),
      maxLengthError(accountHolderName, LIMITS.payoutText, 'Account holder name'),
    );
    const bankProblem = firstError(
      requiredError(bankName, 'Enter the bank name'),
      maxLengthError(bankName, LIMITS.payoutText, 'Bank name'),
    );
    setHolderError(holderProblem);
    setBankError(bankProblem);
    if (holderProblem || bankProblem) valid = false;
    if (!/^\d{7,12}$/.test(accountNumber.trim())) {
      setAccountError('Enter an account number of 7 to 12 digits');
      valid = false;
    } else {
      setAccountError('');
    }
    if (!valid) return;

    setSaving(true);
    setSaveError('');
    try {
      const details = await payoutService.savePayoutDetails({
        accountHolderName: accountHolderName.trim(),
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
      });
      setSaved(details);
      onSaved(details);
    } catch (requestError: unknown) {
      setSaveError(apiErrorMessage(requestError, 'Could not save payout details. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <DialogTitle id="payout-title" sx={{ fontWeight: 700 }}>
        {existing ? 'Update payout details' : 'Set up payout details'}
      </DialogTitle>
      <DialogContent dividers>
        {saved && (
          <Alert severity="success" sx={{ mb: 2 }}>
            <Typography sx={{ fontWeight: 700 }}>Payout details saved</Typography>
            <Typography sx={{ fontSize: '0.875rem' }}>
              Account ending in {saved.accountLast4}
            </Typography>
          </Alert>
        )}
        {!saved && existing && (
          <Alert severity="info" sx={{ mb: 2 }}>
            <Typography sx={{ fontSize: '0.875rem' }}>
              Account ending in {existing.accountLast4}
            </Typography>
          </Alert>
        )}
        {saveError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {saveError}
          </Alert>
        )}
        {!saved && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField
              label="Account holder name"
              value={accountHolderName}
              onChange={(event) => setAccountHolderName(event.target.value)}
              error={holderError !== ''}
              helperText={holderError}
              fullWidth
            />
            <TextField
              label="Bank name"
              value={bankName}
              onChange={(event) => setBankName(event.target.value)}
              error={bankError !== ''}
              helperText={bankError}
              fullWidth
            />
            <TextField
              label="Account number"
              value={accountNumber}
              onChange={(event) => setAccountNumber(event.target.value.replace(/\D/g, '').slice(0, 12))}
              error={accountError !== ''}
              helperText={accountError || '7 to 12 digits. Only the last 4 digits are kept.'}
              slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 12 } }}
              fullWidth
            />
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose}>{saved ? 'Close' : 'Cancel'}</Button>
        {!saved && (
          <Button
            variant="contained"
            onClick={() => void handleSave()}
            disabled={saving}
            disableElevation
            sx={{ backgroundColor: '#1B4D3E', '&:hover': { backgroundColor: '#163F33' } }}
          >
            {saving ? <CircularProgress size={20} color="inherit" /> : 'Save payout details'}
          </Button>
        )}
      </DialogActions>
    </>
  );
}
