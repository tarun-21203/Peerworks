import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  List,
  ListItem,
  Typography,
} from '@mui/material';

type AccountSuspendedDialogProps = {
  open: boolean;
  adminEmails: string[];
  /** The administrator's reason for the suspension; the line is left out when null. */
  reason?: string | null;
  /** Called only from OK; the popup cannot be dismissed any other way. */
  onClose: () => void;
};

/**
 * US-46 AC2: tells a suspended user their account is suspended and lists
 * every administrator to contact. It blocks the rest of the screen, and
 * with no Dialog onClose, Escape and backdrop clicks do nothing, so OK is
 * the only way out.
 */
export default function AccountSuspendedDialog({
  open,
  adminEmails,
  reason = null,
  onClose,
}: AccountSuspendedDialogProps) {
  return (
    <Dialog
      open={open}
      fullWidth
      maxWidth="xs"
      aria-labelledby="account-suspended-title"
      aria-describedby="account-suspended-message"
    >
      <DialogTitle id="account-suspended-title" sx={{ fontWeight: 700 }}>
        Account suspended
      </DialogTitle>
      <DialogContent dividers>
        <Typography id="account-suspended-message" sx={{ color: '#374151' }}>
          Your account has been suspended. Please contact admin.
        </Typography>
        {reason && (
          <Typography sx={{ mt: 1.5, color: '#374151', overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>
            <strong>Reason:</strong> {reason}
          </Typography>
        )}
        {adminEmails.length > 0 && (
          <List dense aria-label="Administrator emails" sx={{ mt: 1 }}>
            {adminEmails.map((email) => (
              <ListItem key={email} disableGutters>
                <Link href={`mailto:${email}`} sx={{ overflowWrap: 'anywhere' }}>
                  {email}
                </Link>
              </ListItem>
            ))}
          </List>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <Button variant="contained" onClick={onClose} autoFocus sx={{ textTransform: 'none', fontWeight: 600 }}>
          OK
        </Button>
      </DialogActions>
    </Dialog>
  );
}
