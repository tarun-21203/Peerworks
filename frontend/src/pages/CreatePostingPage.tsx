import { useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  FormControl,
  FormHelperText,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Typography,
} from '@mui/material';
import { useAuth } from '../auth/AuthContext';
import Layout from '../components/Layout';
import { postingService } from '../services/postingService';
import type { CommitmentType } from '../types';

/**
 * US-07 Create a Posting, laid out per the Figma "Create a posting" frame, with fields matched
 * to POST /api/v1/postings. The API owns the required-field rules:
 * the form sends whatever was typed and shows each `fieldErrors` message under its field.
 * Publishing also needs an active profile (US-04 AC3), so an incomplete profile disables Publish.
 */
const DOMAIN_OPTIONS = ['Software', 'Data Science', 'Design', 'Research', 'Tutoring'];
const COMMITMENT_OPTIONS: { label: string; value: CommitmentType }[] = [
  { label: 'Part-time', value: 'PART_TIME' },
  { label: 'Flexible', value: 'FLEXIBLE' },
  { label: 'One-time', value: 'ONE_TIME' },
];

type FieldName =
  | 'title'
  | 'description'
  | 'skillNeeded'
  | 'domain'
  | 'timeCommitment'
  | 'commitmentType'
  | 'compensation';

type FieldErrors = Partial<Record<FieldName, string>>;

export default function CreatePostingPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const profileIncomplete = user !== null && !user.profileComplete;
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [skillNeeded, setSkillNeeded] = useState('');
  const [domain, setDomain] = useState('Software');
  const [timeCommitment, setTimeCommitment] = useState('');
  const [commitmentType, setCommitmentType] = useState<CommitmentType>('PART_TIME');
  const [compensation, setCompensation] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFieldErrors({});
    setFormError('');
    try {
      const created = await postingService.createPosting({
        title,
        description,
        skillNeeded,
        domain,
        timeCommitment,
        commitmentType,
        compensation: compensation === '' ? null : Number(compensation),
      });
      navigate(`/postings/${created.id}`);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.data?.fieldErrors) {
        setFieldErrors(error.response.data.fieldErrors);
        setFormError('Please fill in the highlighted fields.');
      } else if (axios.isAxiosError(error) && typeof error.response?.data?.message === 'string') {
        setFormError(error.response.data.message);
      } else {
        setFormError('Could not publish the posting. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  // Typing in a field clears its old error so the message doesn't linger.
  function clearError(field: FieldName) {
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  return (
    <Layout>
      <Box sx={{ maxWidth: 860 }}>
        <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
          Create a posting
        </Typography>
        <Typography sx={{ color: '#374151', mb: 3.5 }}>
          Tell students what you need help with. Your posting goes live as soon as you publish it.
        </Typography>
        {profileIncomplete && (
          <Alert
            severity="info"
            sx={{ mb: 3 }}
            action={
              <Button color="inherit" size="small" component={RouterLink} to="/profile/edit">
                Complete profile
              </Button>
            }
          >
            Complete your profile to publish a posting. Add a department and at least one interest.
          </Alert>
        )}
        <Card
          elevation={0}
          sx={{ border: '1px solid #E5E7EB', borderRadius: '12px', backgroundColor: '#FFFFFF' }}
        >
          <CardContent sx={{ p: { xs: 3, md: 3.5 } }}>
            <Box
              component="form"
              noValidate
              onSubmit={onSubmit}
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                gap: 2.5,
              }}
            >
              {formError && (
                <Alert severity="error" sx={{ gridColumn: '1 / -1' }}>
                  {formError}
                </Alert>
              )}

              <TextField
                label="Title"
                required
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  clearError('title');
                }}
                error={!!fieldErrors.title}
                helperText={fieldErrors.title}
                sx={{ gridColumn: '1 / -1' }}
              />
              <TextField
                label="Description"
                required
                value={description}
                onChange={(e) => {
                  setDescription(e.target.value);
                  clearError('description');
                }}
                multiline
                rows={5}
                error={!!fieldErrors.description}
                helperText={fieldErrors.description}
                sx={{ gridColumn: '1 / -1' }}
              />

              <FormControl error={!!fieldErrors.domain}>
                <InputLabel id="domain-label">Domain</InputLabel>
                <Select
                  labelId="domain-label"
                  value={domain}
                  label="Domain"
                  onChange={(e) => {
                    setDomain(e.target.value);
                    clearError('domain');
                  }}
                >
                  {DOMAIN_OPTIONS.map((d) => (
                    <MenuItem key={d} value={d}>
                      {d}
                    </MenuItem>
                  ))}
                </Select>
                {fieldErrors.domain && <FormHelperText>{fieldErrors.domain}</FormHelperText>}
              </FormControl>
              <TextField
                label="Skill needed"
                required
                value={skillNeeded}
                onChange={(e) => {
                  setSkillNeeded(e.target.value);
                  clearError('skillNeeded');
                }}
                error={!!fieldErrors.skillNeeded}
                helperText={fieldErrors.skillNeeded}
              />

              <TextField
                label="Time commitment"
                required
                value={timeCommitment}
                onChange={(e) => {
                  setTimeCommitment(e.target.value);
                  clearError('timeCommitment');
                }}
                error={!!fieldErrors.timeCommitment}
                helperText={fieldErrors.timeCommitment ?? 'For example, 10 hours/week'}
              />
              <FormControl error={!!fieldErrors.commitmentType}>
                <InputLabel id="commitment-label">Commitment type</InputLabel>
                <Select
                  labelId="commitment-label"
                  value={commitmentType}
                  label="Commitment type"
                  onChange={(e) => setCommitmentType(e.target.value as CommitmentType)}
                >
                  {COMMITMENT_OPTIONS.map((opt) => (
                    <MenuItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </MenuItem>
                  ))}
                </Select>
                {fieldErrors.commitmentType && (
                  <FormHelperText>{fieldErrors.commitmentType}</FormHelperText>
                )}
              </FormControl>

              <TextField
                label="Compensation per hour"
                required
                type="number"
                value={compensation}
                onChange={(e) => {
                  setCompensation(e.target.value);
                  clearError('compensation');
                }}
                error={!!fieldErrors.compensation}
                helperText={fieldErrors.compensation}
                slotProps={{
                  input: { startAdornment: <InputAdornment position="start">$</InputAdornment> },
                  htmlInput: { min: 0, step: '0.01' },
                }}
              />

              <Box
                sx={{
                  gridColumn: '1 / -1',
                  display: 'flex',
                  gap: 2,
                  justifyContent: 'flex-end',
                  alignItems: 'center',
                  mt: 0.5,
                }}
              >
                <Button
                  type="button"
                  variant="text"
                  onClick={() => navigate('/postings')}
                  sx={{ textTransform: 'none', fontWeight: 600, fontSize: '1rem', color: '#1B4D3E' }}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="contained"
                  disableElevation
                  disabled={submitting || profileIncomplete}
                  sx={{
                    px: 3,
                    py: 1.2,
                    borderRadius: '8px',
                    textTransform: 'none',
                    fontWeight: 600,
                    fontSize: '1rem',
                    backgroundColor: '#1B4D3E',
                    '&:hover': { backgroundColor: '#163F33' },
                  }}
                >
                  {submitting ? 'Publishing…' : 'Publish posting'}
                </Button>
              </Box>
            </Box>
          </CardContent>
        </Card>
      </Box>
    </Layout>
  );
}
