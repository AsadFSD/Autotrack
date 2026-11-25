import React, { useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import { 
  Lock, 
  KeyRound, 
  Eye, 
  EyeOff, 
  CheckCircle2, 
  AlertCircle, 
  ArrowLeft, 
  Car, 
  ShieldCheck, 
  Mail, 
  RefreshCw,
  Check
} from 'lucide-react';
import { authAPI } from '../authAPI';
import Input from '../../../components/common/Input';
import Button from '../../../components/common/Button';

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const tokenFromUrl = searchParams.get('token') || '';
  const [token, setToken] = useState(tokenFromUrl);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [showRequestForm, setShowRequestForm] = useState(!tokenFromUrl);
  const [forgotEmail, setForgotEmail] = useState('');
  const [isForgotLoading, setIsForgotLoading] = useState(false);
  const [forgotSuccessMsg, setForgotSuccessMsg] = useState('');
  const [forgotErrorMsg, setForgotErrorMsg] = useState('');

  const pwHasLen = password.length >= 8;
  const pwHasUpper = /[A-Z]/.test(password);
  const pwHasLower = /[a-z]/.test(password);
  const pwHasNum = /[0-9]/.test(password);
  const pwMatches = confirmPassword ? password === confirmPassword : false;
  const isFormValid = pwHasLen && pwMatches && (token.trim().length > 0);

  const handleResetSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage('');

    if (!token.trim()) {
      setErrorMessage('A valid password reset token is required. Please use the link sent to your email or request a new one below.');
      return;
    }

    if (password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please verify both fields.');
      return;
    }

    setIsSubmitting(true);
    try {
      await authAPI.resetPassword({
        token: token.trim(),
        password
      });
      setIsSuccess(true);
    } catch (err) {
      const msg = err.response?.data?.message || err.response?.data?.error || 'Password reset failed. The token may be invalid or expired.';
      setErrorMessage(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRequestNewLink = async (e) => {
    e.preventDefault();
    setForgotErrorMsg('');
    setForgotSuccessMsg('');

    if (!forgotEmail.trim()) {
      setForgotErrorMsg('Please enter your account email address.');
      return;
    }

    setIsForgotLoading(true);
    try {
      const res = await authAPI.forgotPassword(forgotEmail.trim());
      setForgotSuccessMsg(res.message || 'If an account exists with that email, a password reset link has been dispatched.');
      setForgotEmail('');
    } catch (err) {
      setForgotErrorMsg(err.response?.data?.message || 'Unable to request password reset. Please try again.');
    } finally {
      setIsForgotLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex items-center justify-between mb-6">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Sign In</span>
          </Link>
          <Link
            to="/"
            className="text-xs font-semibold text-slate-400 hover:text-slate-600 transition-colors"
          >
            Home
          </Link>
        </div>

        <div className="text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-gradient-to-tr from-blue-700 to-indigo-600 shadow-md shadow-blue-600/20 mb-3 text-white">
            <Car className="w-6 h-6" />
          </div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            AutoTrack
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Secure Automotive Lifecycle &amp; Roadside Rescue Platform
          </p>
        </div>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-xl shadow-slate-200/50 sm:rounded-2xl sm:px-10 border border-slate-100">
          {isSuccess ? (
            <div className="text-center py-4 space-y-4 animate-fade-in">
              <div className="w-14 h-14 bg-emerald-50 text-emerald-600 rounded-full flex items-center justify-center mx-auto ring-8 ring-emerald-50/50">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Password Reset Complete!</h3>
                <p className="text-sm text-slate-600 mt-1.5">
                  Your AutoTrack account password has been updated successfully. You can now sign in with your new credentials.
                </p>
              </div>
              <div className="pt-2">
                <Button
                  variant="primary"
                  onClick={() => navigate('/login', { replace: true, state: { resetSuccessNotice: true } })}
                  className="w-full py-2.5 text-sm font-semibold rounded-xl shadow-md shadow-blue-600/20"
                >
                  Sign In to Dashboard
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <div className="flex items-center gap-2 text-blue-700 font-semibold text-xs uppercase tracking-wider mb-1">
                  <ShieldCheck className="w-4 h-4" />
                  <span>Credential Security</span>
                </div>
                <h3 className="text-xl font-bold text-slate-900">
                  {showRequestForm ? 'Forgot Your Password?' : 'Set New Password'}
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {showRequestForm
                    ? 'Enter your registered email address and we will dispatch a secure reset link.'
                    : 'Choose a strong, unique password to secure your account.'}
                </p>
              </div>

              {!showRequestForm && tokenFromUrl && (
                <div className="mb-5 p-2.5 bg-blue-50/80 border border-blue-100 rounded-xl flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 truncate text-blue-900">
                    <KeyRound className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span className="truncate font-mono font-medium text-[11px]">
                      Token: {tokenFromUrl.substring(0, 8)}...{tokenFromUrl.substring(tokenFromUrl.length - 6)}
                    </span>
                  </div>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-blue-200/70 text-blue-800">
                    Verified Link
                  </span>
                </div>
              )}

              {errorMessage && (
                <div className="mb-5 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-rose-700 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-semibold">{errorMessage}</p>
                    <button
                      type="button"
                      onClick={() => setShowRequestForm(true)}
                      className="text-blue-700 underline hover:text-blue-800 font-medium block"
                    >
                      Need a new reset link? Click here to request one.
                    </button>
                  </div>
                </div>
              )}

              {!showRequestForm ? (
                <form onSubmit={handleResetSubmit} className="space-y-4">
                  {!tokenFromUrl && (
                    <Input
                      label="Reset Token"
                      type="text"
                      placeholder="Paste your reset token UUID"
                      value={token}
                      onChange={(e) => setToken(e.target.value)}
                      leftIcon={<KeyRound className="w-4 h-4 text-slate-400" />}
                      required
                    />
                  )}

                  <Input
                    label="New Password"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Minimum 8 characters"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    leftIcon={<Lock className="w-4 h-4 text-slate-400" />}
                    rightAction={
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="p-1 text-slate-400 hover:text-slate-600 focus:outline-none transition-colors"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    }
                    required
                    autoComplete="new-password"
                  />

                  <Input
                    label="Confirm New Password"
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Repeat new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    leftIcon={<Lock className="w-4 h-4 text-slate-400" />}
                    rightAction={
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="p-1 text-slate-400 hover:text-slate-600 focus:outline-none transition-colors"
                        aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    }
                    required
                    autoComplete="new-password"
                  />

                  <div className="bg-slate-50 border border-slate-200/60 rounded-xl p-3 text-[11px] text-slate-600 space-y-1.5">
                    <p className="font-semibold text-slate-700 uppercase tracking-wider text-[10px]">
                      Security Requirements
                    </p>
                    <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                      <div className={`flex items-center gap-1.5 ${pwHasLen ? 'text-emerald-700 font-medium' : 'text-slate-500'}`}>
                        <Check className={`w-3.5 h-3.5 ${pwHasLen ? 'text-emerald-600' : 'text-slate-300'}`} />
                        <span>8+ Characters</span>
                      </div>
                      <div className={`flex items-center gap-1.5 ${pwMatches && confirmPassword ? 'text-emerald-700 font-medium' : 'text-slate-500'}`}>
                        <Check className={`w-3.5 h-3.5 ${pwMatches && confirmPassword ? 'text-emerald-600' : 'text-slate-300'}`} />
                        <span>Passwords Match</span>
                      </div>
                      <div className={`flex items-center gap-1.5 ${pwHasUpper ? 'text-emerald-700 font-medium' : 'text-slate-500'}`}>
                        <Check className={`w-3.5 h-3.5 ${pwHasUpper ? 'text-emerald-600' : 'text-slate-300'}`} />
                        <span>Uppercase letter</span>
                      </div>
                      <div className={`flex items-center gap-1.5 ${pwHasNum ? 'text-emerald-700 font-medium' : 'text-slate-500'}`}>
                        <Check className={`w-3.5 h-3.5 ${pwHasNum ? 'text-emerald-600' : 'text-slate-300'}`} />
                        <span>Number (0-9)</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2">
                    <Button
                      type="submit"
                      variant="primary"
                      disabled={isSubmitting || !isFormValid}
                      className="w-full py-2.5 text-sm font-semibold rounded-xl shadow-md shadow-blue-600/20"
                    >
                      {isSubmitting ? 'Updating Password…' : 'Update Password'}
                    </Button>
                  </div>

                  <div className="text-center pt-2">
                    <button
                      type="button"
                      onClick={() => setShowRequestForm(true)}
                      className="text-xs font-semibold text-slate-500 hover:text-blue-600 transition-colors"
                    >
                      Lost or expired link? Request a new reset email
                    </button>
                  </div>
                </form>
              ) : (
                <form onSubmit={handleRequestNewLink} className="space-y-4">
                  {forgotSuccessMsg && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">{forgotSuccessMsg}</p>
                        <p className="text-[11px] text-emerald-700 mt-1">
                          Please check your email inbox and spam folder. Click the reset link in the message to return here.
                        </p>
                      </div>
                    </div>
                  )}

                  {forgotErrorMsg && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{forgotErrorMsg}</span>
                    </div>
                  )}

                  <Input
                    label="Account Email Address"
                    type="email"
                    placeholder="Enter your registered email"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    leftIcon={<Mail className="w-4 h-4 text-slate-400" />}
                    required
                  />

                  <div className="pt-1">
                    <Button
                      type="submit"
                      variant="primary"
                      disabled={isForgotLoading}
                      className="w-full py-2.5 text-sm font-semibold rounded-xl shadow-md shadow-blue-600/20"
                    >
                      {isForgotLoading ? 'Sending Reset Link…' : 'Send Password Reset Link'}
                    </Button>
                  </div>

                  {tokenFromUrl && (
                    <div className="text-center pt-1">
                      <button
                        type="button"
                        onClick={() => setShowRequestForm(false)}
                        className="text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors"
                      >
                        Return to Set Password form with existing token
                      </button>
                    </div>
                  )}
                </form>
              )}
            </>
          )}
        </div>

        <div className="mt-6 text-center text-xs text-slate-400 space-y-1">
          <p>AutoTrack Encrypted Multi-Factor Authentication &amp; Fleet Security</p>
          <p>© {new Date().getFullYear()} AutoTrack. All rights reserved.</p>
        </div>
      </div>
    </div>
  );
};

export default ResetPassword;
