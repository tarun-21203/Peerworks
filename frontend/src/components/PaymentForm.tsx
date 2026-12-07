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
import { cardExpiryError } from '../lib/validation';

/** Keeps only digits, up to the field's length. */
const digits = (value: string, max: number) => value.replace(/\D/g, '').slice(0, max);
import { paymentService } from '../services/paymentService';
import type { Payment } from '../types';

type PaymentFormProps = {
  open: boolean;
  applicationId: number;
  onClose: () => void;
  onPaid: (payment: Payment) => void;
};

/** Pay the agreed amount into escrow (US-39). Payments are simulated: no real money moves. */
export default function PaymentForm({ open, applicationId, onClose, onPaid }: PaymentFormProps) {
  const [cardNumber, setCardNumber] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvc, setCvc] = useState('');
  const [cardError, setCardError] = useState('');
  const [expiryError, setExpiryError] = useState('');
  const [cvcError, setCvcError] = useState('');
  const [payError, setPayError] = useState('');
  const [paid, setPaid] = useState<Payment | null>(null);
  const [noPaymentNeeded, setNoPaymentNeeded] = useState(false);
  const [paying, setPaying] = useState(false);

  const handlePay = async () => {
    let valid = true;
    if (!/^\d{16}$/.test(cardNumber.trim())) {
      setCardError('Enter a 16-digit card number');
      valid = false;
    } else {
      setCardError('');
    }
    const expiryProblem = cardExpiryError(expiry);
    setExpiryError(expiryProblem);
    if (expiryProblem) valid = false;
    if (!/^\d{3}$/.test(cvc.trim())) {
      setCvcError('Enter the 3-digit CVC');
      valid = false;
    } else {
      setCvcError('');
    }
    if (!valid) return;

    setPaying(true);
    setPayError('');
    try {
      const payment = await paymentService.pay(applicationId, {
        cardNumber: cardNumber.trim(),
        expiry: expiry.trim(),
        cvc: cvc.trim(),
      });
      if (payment.status === 'NO_PAYMENT_REQUIRED') {
        setNoPaymentNeeded(true);
      } else {
        setPaid(payment);
        onPaid(payment);
      }
    } catch (requestError: unknown) {
      setPayError(
        apiErrorMessage(requestError, 'Payment declined. Nothing was held. Try another card.'),
      );
    } finally {
      setPaying(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="pay-title">
      <DialogTitle id="pay-title" sx={{ fontWeight: 700 }}>
        Pay into escrow
      </DialogTitle>
      <DialogContent dividers>
        {paid && (
          <Alert severity="success" sx={{ mb: 2 }}>
            <Typography sx={{ fontWeight: 700 }}>Payment held</Typography>
            {paid.cardLast4 && (
              <Typography sx={{ fontSize: '0.875rem' }}>Card ending in {paid.cardLast4}</Typography>
            )}
          </Alert>
        )}
        {noPaymentNeeded && (
          <Alert severity="info" sx={{ mb: 2 }}>
            No payment needed for this booking.
          </Alert>
        )}
        {payError && (
          <Alert severity="error" sx={{ mb: 2 }}>
            Payment declined. Nothing was held. Try another card.
          </Alert>
        )}
        {!paid && !noPaymentNeeded && (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
            <TextField
              label="Card number"
              value={cardNumber}
              onChange={(event) => setCardNumber(digits(event.target.value, 16))}
              error={cardError !== ''}
              helperText={cardError || 'Test card 4242424242424242 succeeds; 4000000000000002 declines.'}
              slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 16 } }}
              fullWidth
            />
            <TextField
              label="Expiry (MM/YY)"
              value={expiry}
              onChange={(event) => setExpiry(event.target.value)}
              error={expiryError !== ''}
              helperText={expiryError}
              slotProps={{ htmlInput: { maxLength: 5 } }}
              fullWidth
            />
            <TextField
              label="CVC"
              value={cvc}
              onChange={(event) => setCvc(digits(event.target.value, 3))}
              error={cvcError !== ''}
              helperText={cvcError}
              slotProps={{ htmlInput: { inputMode: 'numeric', maxLength: 3 } }}
              fullWidth
            />
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button onClick={onClose}>{paid || noPaymentNeeded ? 'Close' : 'Cancel'}</Button>
        {!paid && !noPaymentNeeded && (
          <Button
            variant="contained"
            onClick={() => void handlePay()}
            disabled={paying}
            disableElevation
            sx={{ backgroundColor: '#1B4D3E', '&:hover': { backgroundColor: '#163F33' } }}
          >
            {paying ? <CircularProgress size={20} color="inherit" /> : 'Pay'}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
