import { useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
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
import {
  LIMITS,
  firstError,
  hoursError,
  hoursFromTimeCommitment,
  maxLengthError,
  moneyError,
  requiredError,
  timeCommitmentText,
} from '../lib/validation';
import { postingService } from '../services/postingService';
import type { CommitmentType } from '../types';

/**
 * US-07 Create a Posting, laid out per the Figma "Create a posting" frame, with fields matched
 * to POST /api/v1/postings. The API owns the required-field rules:
 * the form sends whatever was typed and shows each `fieldErrors` message under its field.
 * Publishing also needs an active profile (US-04 AC3), so an incomplete profile disables Publish.
 * The same form edits an open posting at /my-postings/:id/edit (US-10), prefilled and sent with PUT.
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

/** The form's values as typed; hours and compensation stay text until they are sent. */
interface PostingForm {
  title: string;
  description: string;
  skillNeeded: string;
  hours: string;
  compensation: string;
}

/** Every rule the server applies, checked before anything is sent. */
function fieldErrorsOf(form: PostingForm): FieldErrors {
  const errors: FieldErrors = {
    title: firstError(
      requiredError(form.title, 'Title is required'),
      maxLengthError(form.title, LIMITS.title, 'Title'),
    ),
    description: firstError(
      requiredError(form.description, 'Description is required'),
      maxLengthError(form.description, LIMITS.description, 'Description'),
    ),
    skillNeeded: firstError(
      requiredError(form.skillNeeded, 'Skill needed is required'),
      maxLengthError(form.skillNeeded, LIMITS.skill, 'Skill needed'),
    ),
    timeCommitment: hoursError(form.hours),
    compensation: moneyError(form.compensation, 'Compensation'),
  };
  return Object.fromEntries(Object.entries(errors).filter(([, message]) => message)) as FieldErrors;
}

/** Keeps only digits, so letters can never be typed into the hours. */
const digitsOnly = (value: string) => value.replace(/\D/g, '').slice(0, 3);

/** Dollars and cents only: a change that would make anything else is ignored. */
const isMoneyDraft = (value: string) => /^\d{0,8}(\.\d{0,2})?$/.test(value);

export default function CreatePostingPage() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { user } = useAuth();
  const profileIncomplete = !isEdit && user !== null && !user.profileComplete;
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [skillNeeded, setSkillNeeded] = useState('');
  const [domain, setDomain] = useState('Software');
  const [hours, setHours] = useState('');
  const [commitmentType, setCommitmentType] = useState<CommitmentType>('PART_TIME');
  const [compensation, setCompensation] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState('');
  const isOneTime = commitmentType === 'ONE_TIME';

  // Edit mode: prefill the form with the poster's open posting.
  useEffect(() => {
    if (!id) return;
    let active = true;
    postingService
      .getPostingById(id)
      .then((posting) => {
        if (!active) return;
        if (!posting.isOwner) {
          setLoadError('You can only edit your own postings.');
        } else if (posting.status !== 'OPEN') {
          setLoadError('Only open postings can be edited.');
        } else {
          setTitle(posting.title);
          setDescription(posting.description);
          setSkillNeeded(posting.skillNeeded ?? '');
          setDomain(posting.domain);
          setHours(hoursFromTimeCommitment(posting.timeCommitment));
          setCommitmentType(posting.commitmentType);
          setCompensation(String(posting.compensation));
        }
      })
      .catch(() => {
        if (active) setLoadError('Could not load this posting. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const found = fieldErrorsOf({ title, description, skillNeeded, hours, compensation });
    setFieldErrors(found);
    if (Object.keys(found).length > 0) {
      setFormError('Please fill in the highlighted fields.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      const input = {
        title: title.trim(),
        description: description.trim(),
        skillNeeded: skillNeeded.trim(),
        domain,
        timeCommitment: timeCommitmentText(hours, commitmentType),
        commitmentType,
        compensation: Number(compensation),
      };
      const saved = id
        ? await postingService.updatePosting(id, input)
        : await postingService.createPosting(input);
      navigate(`/postings/${saved.id}`);
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.data?.fieldErrors) {
        setFieldErrors(error.response.data.fieldErrors);
        setFormError('Please fill in the highlighted fields.');
      } else if (axios.isAxiosError(error) && typeof error.response?.data?.message === 'string') {
        setFormError(error.response.data.message);
      } else {
        setFormError(
          isEdit ? 'Could not save your changes. Please try again.' : 'Could not publish the posting. Please try again.',
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  // Typing in a field clears its old error so the message doesn't linger.
  function clearError(field: FieldName) {
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  // Leaving a field shows its problem straight away, before Publish is pressed.
  function checkField(field: FieldName) {
    const message = fieldErrorsOf({ title, description, skillNeeded, hours, compensation })[field];
    setFieldErrors((prev) => ({ ...prev, [field]: message }));
  }

  return (
    <Layout>
      <Box sx={{ maxWidth: 860 }}>
        <Typography variant="h4" sx={{ fontWeight: 800, color: '#111827', mb: 1 }}>
          {isEdit ? 'Edit posting' : 'Create a posting'}
        </Typography>
        <Typography sx={{ color: '#374151', mb: 3.5 }}>
          {isEdit
            ? 'Update the details of your open posting. Students see the changes right away.'
            : 'Tell students what you need help with. Your posting goes live as soon as you publish it.'}
        </Typography>
        {loading && (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress sx={{ color: '#1B4D3E' }} />
          </Box>
        )}
        {loadError && (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" component={RouterLink} to="/my-postings">
                My postings
              </Button>
            }
          >
            {loadError}
          </Alert>
        )}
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
        {!loading && !loadError && (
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
                  onBlur={() => checkField('title')}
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
                  onBlur={() => checkField('description')}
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
                  onBlur={() => checkField('skillNeeded')}
                  error={!!fieldErrors.skillNeeded}
                  helperText={fieldErrors.skillNeeded}
                />

                <TextField
                  label={isOneTime ? 'Total hours' : 'Hours per week'}
                  required
                  value={hours}
                  onChange={(e) => {
                    setHours(digitsOnly(e.target.value));
                    clearError('timeCommitment');
                  }}
                  onBlur={() => checkField('timeCommitment')}
                  error={!!fieldErrors.timeCommitment}
                  helperText={fieldErrors.timeCommitment ?? 'A whole number from 1 to 168'}
                  slotProps={{
                    input: {
                      endAdornment: (
                        <InputAdornment position="end">{isOneTime ? 'hours total' : 'hours/week'}</InputAdornment>
                      ),
                    },
                    htmlInput: { inputMode: 'numeric', maxLength: 3 },
                  }}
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
                  label={isOneTime ? 'Total compensation (flat fee)' : 'Compensation per hour'}
                  required
                  value={compensation}
                  onChange={(e) => {
                    if (!isMoneyDraft(e.target.value)) return;
                    setCompensation(e.target.value);
                    clearError('compensation');
                  }}
                  onBlur={() => checkField('compensation')}
                  error={!!fieldErrors.compensation}
                  helperText={fieldErrors.compensation ?? (isOneTime ? 'One payment for the whole task' : undefined)}
                  slotProps={{
                    input: { startAdornment: <InputAdornment position="start">$</InputAdornment> },
                    htmlInput: { inputMode: 'decimal' },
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
                    onClick={() => navigate(isEdit ? '/my-postings' : '/postings')}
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
                    {isEdit
                      ? submitting
                        ? 'Saving…'
                        : 'Save changes'
                      : submitting
                        ? 'Publishing…'
                        : 'Publish posting'}
                  </Button>
                </Box>
              </Box>
            </CardContent>
          </Card>
        )}
      </Box>
    </Layout>
  );
}
