import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Lock, ShieldCheck, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  completePasswordReset,
  requestPasswordReset,
} from '../services/authClient';
import { Card } from '../components/ui/Card';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Button } from '../components/ui/Button';
import { MEDICAL_SPECIALTIES } from '../data/platformData';

type AuthMode = 'login' | 'register' | 'forgot';

function getRoleDashboardPath(role: string): string {
  if (role === 'hospital_admin') return '/hospital-dashboard';
  if (role === 'doctor') return '/doctor-dashboard';
  return '/dashboard';
}

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { login, register, firebaseAuthConfigured } = useAuth();

  const paramMode = searchParams.get('mode');
  const initialMode: AuthMode =
    paramMode === 'register' ? 'register' : paramMode === 'forgot' ? 'forgot' : 'login';
  const explicitRedirect = searchParams.get('redirect') || '';

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [role, setRole] = useState<'patient' | 'doctor' | 'hospital_admin'>('patient');
  const [organizationName, setOrganizationName] = useState('');
  const [specialization, setSpecialization] = useState('general-physician');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Forgot / Reset Password state
  const [resetMessage, setResetMessage] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [resetComplete, setResetComplete] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setError('');
    setResetMessage('');
    setResetComplete(false);
    setSearchParams({ mode: nextMode });
  };

  const handleLoginOrRegister = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');

    if (mode === 'register' && fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (mode === 'register' && role === 'hospital_admin' && organizationName.trim().length < 3) {
      setError('Please enter your hospital name (at least 3 characters).');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (mode === 'register' && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const authedUser =
        mode === 'register'
          ? await register({
              fullName: fullName.trim(),
              email: email.trim(),
              password,
              phone: phone.trim(),
              city: city.trim(),
              role,
              organizationName: organizationName.trim() || undefined,
              specialization: role === 'doctor' ? specialization : undefined,
            })
          : await login(email.trim(), password);

      const destination = explicitRedirect || getRoleDashboardPath(authedUser.role);
      navigate(destination, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestReset = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setResetMessage('');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter the email address associated with your account.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await requestPasswordReset(email.trim());
      setResetMessage(res.message);
      if (res.devResetToken) {
        setResetToken(res.devResetToken);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process reset request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteReset = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!resetToken.trim() || newPassword.length < 8) {
      setError('Enter the reset token and a new password (minimum 8 characters).');
      return;
    }
    setSubmitting(true);
    try {
      const res = await completePasswordReset(resetToken.trim(), newPassword);
      setResetMessage(res.message);
      setResetComplete(true);
      setNewPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="section">
      <div className="container">
        <div className="auth-split">
          <div className="stack-md">
            <div className="auth-split__media">
              <img
                src="/images/auth-care-welcome.jpg"
                alt="Welcoming modern healthcare clinic hallway with natural warm light"
              />
            </div>
            <div className="stack-sm">
              <h2 style={{ fontSize: '1.35rem', fontWeight: 700 }}>
                One calm space for your healthcare journey
              </h2>
              <p style={{ fontSize: '0.9rem', lineHeight: 1.65 }}>
                Manage appointments, saved hospitals and doctors, private online
                consultations, and verified patient reviews with strict account privacy.
              </p>
            </div>
          </div>

          <Card padded="lg" className="stack-md">
          <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
            <Badge variant="sage">
              <ShieldCheck size={13} />
              {firebaseAuthConfigured
                ? 'Firebase Authentication'
                : 'Secure Session Auth (scrypt + HttpOnly Cookie)'}
            </Badge>
            <Lock size={18} color="#244B68" />
          </div>

          <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>
            {mode === 'login'
              ? 'Sign in to JEEVAN PATH AI'
              : mode === 'register'
              ? 'Create Patient Account'
              : 'Reset Your Password'}
          </h1>

          <div className="row-wrap">
            <Button
              type="button"
              variant={mode === 'login' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => switchMode('login')}
            >
              Login
            </Button>
            <Button
              type="button"
              variant={mode === 'register' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => switchMode('register')}
            >
              Register
            </Button>
            <Button
              type="button"
              variant={mode === 'forgot' ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => switchMode('forgot')}
            >
              Forgot Password
            </Button>
          </div>

          {mode === 'forgot' ? (
            <div className="stack-md">
              {resetComplete ? (
                <div className="stack-md">
                  <div className="notice-banner notice-banner--sage">
                    <CheckCircle2 size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
                    <span>{resetMessage}</span>
                  </div>
                  <Button variant="primary" onClick={() => switchMode('login')}>
                    Return to Login
                  </Button>
                </div>
              ) : (
                <>
                  <form onSubmit={handleRequestReset} className="stack-md" noValidate>
                    <Input
                      label="Account Email Address"
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                    <Button type="submit" variant="primary" disabled={submitting} fullWidth>
                      <KeyRound size={15} />
                      {submitting ? 'Processing...' : 'Send Password Reset Instructions'}
                    </Button>
                  </form>

                  {resetMessage && (
                    <div className="notice-banner" role="status">
                      <span>{resetMessage}</span>
                    </div>
                  )}

                  {resetToken && (
                    <form
                      onSubmit={handleCompleteReset}
                      className="stack-md"
                      style={{
                        borderTop: '1px solid var(--color-border-subtle)',
                        paddingTop: 'var(--space-4)',
                      }}
                      noValidate
                    >
                      <Input
                        label="Reset Token"
                        value={resetToken}
                        onChange={(e) => setResetToken(e.target.value)}
                      />
                      <Input
                        label="New Password"
                        type="password"
                        placeholder="Minimum 8 characters"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                      <Button type="submit" variant="sage" disabled={submitting} fullWidth>
                        Update Password
                      </Button>
                    </form>
                  )}
                </>
              )}

              {error && (
                <p className="field__error" role="alert">
                  {error}
                </p>
              )}
            </div>
          ) : (
            <form onSubmit={handleLoginOrRegister} className="stack-md" noValidate>
              {mode === 'register' && (
                <>
                  <Select
                    label="Account Role"
                    value={role}
                    onChange={(e) =>
                      setRole(e.target.value as 'patient' | 'doctor' | 'hospital_admin')
                    }
                    options={[
                      { value: 'patient', label: 'Patient' },
                      { value: 'doctor', label: 'Doctor (Verification Pending)' },
                      {
                        value: 'hospital_admin',
                        label: 'Hospital Administrator (Verification Pending)',
                      },
                    ]}
                  />
                  {role === 'hospital_admin' && (
                    <Input
                      label="Hospital Name"
                      placeholder="Official hospital or clinic name"
                      value={organizationName}
                      onChange={(e) => setOrganizationName(e.target.value)}
                    />
                  )}
                  {role === 'doctor' && (
                    <Select
                      label="Primary Specialization"
                      value={specialization}
                      onChange={(e) => setSpecialization(e.target.value)}
                      options={MEDICAL_SPECIALTIES.map((s) => ({
                        value: s.id,
                        label: s.name,
                      }))}
                    />
                  )}
                  <Input
                    label="Full Name"
                    placeholder="Your full name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                  <div className="grid-2">
                    <Input
                      label="Phone Number (Optional)"
                      placeholder="+91 98765 43210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                    <Input
                      label="City (Optional)"
                      placeholder="e.g. Bengaluru"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />
                  </div>
                </>
              )}

              <Input
                label="Email Address"
                type="email"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />

              <Input
                label="Password"
                type="password"
                placeholder="Minimum 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />

              {mode === 'register' && (
                <Input
                  label="Confirm Password"
                  type="password"
                  placeholder="Re-enter your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              )}

              {error && (
                <p className="field__error" role="alert">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                disabled={submitting}
              >
                {submitting
                  ? 'Please wait...'
                  : mode === 'login'
                  ? 'Sign In'
                  : 'Create Patient Account'}
              </Button>
            </form>
          )}
        </Card>
        </div>
      </div>
    </section>
  );
};
