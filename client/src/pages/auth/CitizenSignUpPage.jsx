import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLES, JURISDICTIONS, getWardsForConstituency } from '../../lib/constants';
import {
  validateEmail,
  validatePassword,
  validatePasswordConfirmation,
  validatePersonName,
  validatePhoneNumber,
} from '../../lib/validation';
import AuthCard from '../../components/auth/AuthCard';
import PasswordInput from '../../components/auth/PasswordInput';
import Alert from '../../components/common/Alert';
import { Loader2, CheckCircle2, User, Mail, Phone, MapPin, ShieldCheck } from 'lucide-react';

export default function CitizenSignUpPage() {
  const { signUpCitizen, verifyEmailOtp, resendVerificationEmail } = useAuth();
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    state: 'Uttar Pradesh',
    district: 'Lucknow',
    constituency: 'Lucknow Central',
    ward: '',
    locality: '',
    termsAccepted: false,
  });

  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [emailAlreadyConfirmed, setEmailAlreadyConfirmed] = useState(false);
  const [serverError, setServerError] = useState(null);

  // Email OTP verification state
  const [otpCode, setOtpCode] = useState('');
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpError, setOtpError] = useState(null);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [resendMessage, setResendMessage] = useState(null);

  // Handle district selection and auto-populate available constituencies
  const selectedStateObj = JURISDICTIONS.find((j) => j.state === formData.state) || JURISDICTIONS[0];
  const selectedDistrictObj =
    selectedStateObj.districts.find((d) => d.name === formData.district) || selectedStateObj.districts[0];
  const availableWards = getWardsForConstituency(formData.constituency);
  const selectedWardObj = availableWards.find((w) => w.ward === formData.ward);
  const availableLocalities = selectedWardObj?.localities || [];

  const handleStateChange = (e) => {
    const newState = e.target.value;
    const stateObj = JURISDICTIONS.find((j) => j.state === newState) || JURISDICTIONS[0];
    const firstDistrict = stateObj.districts[0];
    setFormData({
      ...formData,
      state: newState,
      district: firstDistrict.name,
      constituency: firstDistrict.constituencies[0] || '',
      ward: '',
      locality: '',
    });
  };

  const handleDistrictChange = (e) => {
    const newDistrict = e.target.value;
    const districtObj = selectedStateObj.districts.find((d) => d.name === newDistrict);
    setFormData({
      ...formData,
      district: newDistrict,
      constituency: districtObj?.constituencies[0] || '',
      ward: '',
      locality: '',
    });
  };

  const validateForm = () => {
    const newErrors = {};

    const firstErr = validatePersonName(formData.firstName, 'First name', 2);
    if (firstErr) newErrors.firstName = firstErr;

    const lastErr = validatePersonName(formData.lastName, 'Last name', 1);
    if (lastErr) newErrors.lastName = lastErr;

    const emailErr = validateEmail(formData.email);
    if (emailErr) newErrors.email = emailErr;

    const phoneErr = validatePhoneNumber(formData.phone);
    if (phoneErr) newErrors.phone = phoneErr;

    const passErr = validatePassword(formData.password);
    if (passErr) newErrors.password = passErr;

    const confirmErr = validatePasswordConfirmation(formData.password, formData.confirmPassword);
    if (confirmErr) newErrors.confirmPassword = confirmErr;

    if (!formData.state || !formData.district || !formData.constituency) {
      newErrors.constituency = 'Please select your State, District, and Constituency.';
    }

    if (!formData.termsAccepted) {
      newErrors.terms = 'You must accept the terms of use and privacy policy to register.';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setServerError(null);

    if (!validateForm()) return;

    const cleanFirst = formData.firstName.trim().replace(/\s+/g, ' ');
    const cleanLast = formData.lastName.trim().replace(/\s+/g, ' ');
    const fullName = `${cleanFirst} ${cleanLast}`.trim();

    setSubmitting(true);
    try {
      const { data, error } = await signUpCitizen({
        email: formData.email,
        password: formData.password,
        firstName: cleanFirst,
        lastName: cleanLast,
        fullName,
        phoneNumber: formData.phone,
        state: formData.state,
        district: formData.district,
        constituency: formData.constituency,
        ward: formData.ward,
        locality: formData.locality,
      });

      if (error) {
        setServerError(error.message);
      } else {
        setEmailAlreadyConfirmed(Boolean(data?.session && data?.user?.email_confirmed_at));
        setSubmitSuccess(true);
      }
    } catch (err) {
      setServerError(err.message || 'An unexpected error occurred during citizen sign up.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setOtpError(null);
    if (!otpCode.trim() || otpCode.trim().length < 6) {
      setOtpError('Please enter the 6-digit verification code sent to your email.');
      return;
    }
    setVerifyingOtp(true);
    const { error } = await verifyEmailOtp({ email: formData.email, token: otpCode });
    setVerifyingOtp(false);
    if (error) {
      setOtpError(error.message);
    } else {
      setOtpVerified(true);
      setTimeout(() => navigate('/citizen/dashboard', { replace: true }), 1200);
    }
  };

  const handleResendVerification = async () => {
    setResendingEmail(true);
    setResendMessage(null);
    setOtpError(null);
    const { error } = await resendVerificationEmail(formData.email);
    setResendingEmail(false);
    if (error) {
      setOtpError(error.message);
    } else {
      setResendMessage('A fresh verification link / OTP has been sent to your email.');
    }
  };

  if (submitSuccess) {
    return (
      <div className="py-12 px-4 sm:px-6 lg:px-8">
        <AuthCard
          title="Verify Your Email"
          subtitle="Complete verification to activate your JanSetu account"
          role={ROLES.CITIZEN}
          footerLink="/citizen/sign-in"
          footerLinkText="Go to Citizen Sign In"
          footerPrompt="Already verified?"
        >
          <div className="text-center space-y-4 py-2">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              {otpVerified || emailAlreadyConfirmed ? (
                <ShieldCheck className="w-7 h-7" />
              ) : (
                <CheckCircle2 className="w-7 h-7" />
              )}
            </div>

            <h3 className="text-base font-bold text-slate-900">
              {otpVerified || emailAlreadyConfirmed
                ? 'Email Verified Successfully'
                : 'Email Verification Required'}
            </h3>

            <p className="text-xs text-slate-600 leading-relaxed">
              {otpVerified || emailAlreadyConfirmed ? (
                <>
                  Your email <strong className="text-slate-900">{formData.email}</strong> is verified. You can now access your Citizen Dashboard.
                </>
              ) : (
                <>
                  We sent a verification link and/or code to <strong className="text-slate-900">{formData.email}</strong>. Your account will not be treated as verified until you confirm it.
                </>
              )}
            </p>

            {!otpVerified && !emailAlreadyConfirmed && (
              <div className="space-y-3 text-left">
                <form onSubmit={handleVerifyOtp} className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <label htmlFor="email-otp" className="block text-xs font-semibold text-slate-700">
                    Enter Email Verification Code (OTP) if provided
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="email-otp"
                      type="text"
                      inputMode="numeric"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="6-digit OTP"
                      className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-mono"
                    />
                    <button
                      type="submit"
                      disabled={verifyingOtp}
                      className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                    >
                      {verifyingOtp ? 'Verifying…' : 'Verify OTP'}
                    </button>
                  </div>
                  {otpError && <p className="text-xs text-rose-600">{otpError}</p>}
                  {resendMessage && <p className="text-xs text-emerald-700 font-medium">{resendMessage}</p>}
                </form>

                <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200 text-xs text-blue-900 space-y-1.5">
                  <p className="font-semibold">Or click the verification link in your inbox</p>
                  <p className="text-[11px] text-blue-800">
                    Check your spam/junk folder if you do not see the email within a minute.
                  </p>
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    disabled={resendingEmail}
                    className="text-xs font-semibold text-blue-700 hover:underline cursor-pointer disabled:opacity-50"
                  >
                    {resendingEmail ? 'Resending…' : 'Resend Verification Email'}
                  </button>
                </div>
              </div>
            )}

            <Link
              to="/citizen/sign-in"
              className="w-full inline-flex items-center justify-center px-4 py-3 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-sm transition-all"
            >
              Proceed to Sign In
            </Link>
          </div>
        </AuthCard>
      </div>
    );
  }

  return (
    <div className="py-12 px-4 sm:px-6 lg:px-8">
      <AuthCard
        title="Citizen Registration"
        subtitle="Create your resident account to report civic issues and track constituency projects."
        role={ROLES.CITIZEN}
        footerLink="/citizen/sign-in"
        footerLinkText="Sign In Here"
        footerPrompt="Already have an account?"
      >
        {serverError && (
          <div className="mb-6">
            <Alert type="error" message={serverError} onClose={() => setServerError(null)} />
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {/* First Name & Last Name (with live validation & correction) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="firstName" className="block text-sm font-medium text-slate-700">
                First Name <span className="text-rose-500">*</span>
              </label>
              <div className="relative rounded-xl shadow-xs">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  id="firstName"
                  type="text"
                  required
                  value={formData.firstName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFormData({ ...formData, firstName: val });
                    setErrors((prev) => ({
                      ...prev,
                      firstName: val.trim() ? validatePersonName(val, 'First name', 2) : null,
                    }));
                  }}
                  placeholder="Ramesh"
                  className={`block w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
                    errors.firstName
                      ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-200'
                      : 'border-slate-300 focus:border-blue-600 focus:ring-blue-100 hover:border-slate-400'
                  }`}
                />
              </div>
              {errors.firstName && <p className="text-xs text-rose-600">{errors.firstName}</p>}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="lastName" className="block text-sm font-medium text-slate-700">
                Last Name <span className="text-rose-500">*</span>
              </label>
              <input
                id="lastName"
                type="text"
                required
                value={formData.lastName}
                onChange={(e) => {
                  const val = e.target.value;
                  setFormData({ ...formData, lastName: val });
                  setErrors((prev) => ({
                    ...prev,
                    lastName: val.trim() ? validatePersonName(val, 'Last name', 1) : null,
                  }));
                }}
                placeholder="Sharma / K."
                className={`block w-full px-3.5 py-2.5 text-sm rounded-xl border bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
                  errors.lastName
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-200'
                    : 'border-slate-300 focus:border-blue-600 focus:ring-blue-100 hover:border-slate-400'
                }`}
              />
              {errors.lastName && <p className="text-xs text-rose-600">{errors.lastName}</p>}
            </div>
          </div>

          {(formData.firstName.trim() || formData.lastName.trim()) && !errors.firstName && !errors.lastName && (
            <p className="text-[11px] text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200/70">
              Profile Display Name: <strong className="text-slate-800">{`${formData.firstName.trim()} ${formData.lastName.trim()}`.trim()}</strong>
            </p>
          )}

          {/* Email */}
          <div className="space-y-1.5">
            <label htmlFor="email" className="block text-sm font-medium text-slate-700">
              Email Address <span className="text-rose-500">*</span>
            </label>
            <div className="relative rounded-xl shadow-xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Mail className="w-4 h-4" />
              </div>
              <input
                id="email"
                type="email"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="citizen@example.com"
                autoComplete="email"
                className={`block w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
                  errors.email
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-200'
                    : 'border-slate-300 focus:border-blue-600 focus:ring-blue-100 hover:border-slate-400'
                }`}
              />
            </div>
            {errors.email && <p className="text-xs text-rose-600">{errors.email}</p>}
          </div>

          {/* Phone (Optional) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="phone" className="block text-sm font-medium text-slate-700">
                Mobile Number
              </label>
              <span className="text-[11px] text-slate-400 font-medium">Optional</span>
            </div>
            <div className="relative rounded-xl shadow-xs">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Phone className="w-4 h-4" />
              </div>
              <input
                id="phone"
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="9876543210"
                className={`block w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
                  errors.phone
                    ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-200'
                    : 'border-slate-300 focus:border-blue-600 focus:ring-blue-100 hover:border-slate-400'
                }`}
              />
            </div>
            {errors.phone && <p className="text-xs text-rose-600">{errors.phone}</p>}
          </div>

          {/* Jurisdiction (State / District / Constituency) */}
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <MapPin className="w-3.5 h-3.5 text-blue-600" />
              <span>Pilot Jurisdiction / Locality</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label htmlFor="state" className="block text-[11px] font-medium text-slate-600 mb-1">
                  State
                </label>
                <select
                  id="state"
                  value={formData.state}
                  onChange={handleStateChange}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
                >
                  {JURISDICTIONS.map((j) => (
                    <option key={j.state} value={j.state}>
                      {j.state}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="district" className="block text-[11px] font-medium text-slate-600 mb-1">
                  District
                </label>
                <select
                  id="district"
                  value={formData.district}
                  onChange={handleDistrictChange}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
                >
                  {selectedStateObj.districts.map((d) => (
                    <option key={d.name} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="constituency" className="block text-[11px] font-medium text-slate-600 mb-1">
                Constituency / Assembly Ward
              </label>
              <select
                id="constituency"
                value={formData.constituency}
                onChange={(e) =>
                  setFormData({ ...formData, constituency: e.target.value, ward: '', locality: '' })
                }
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
              >
                {selectedDistrictObj?.constituencies?.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {availableWards.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label htmlFor="ward" className="block text-[11px] font-medium text-slate-600 mb-1">
                    Ward
                  </label>
                  <select
                    id="ward"
                    value={formData.ward}
                    onChange={(e) => setFormData({ ...formData, ward: e.target.value, locality: '' })}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800"
                  >
                    <option value="">Select Ward</option>
                    {availableWards.map((w) => (
                      <option key={w.ward} value={w.ward}>
                        {w.ward}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="locality" className="block text-[11px] font-medium text-slate-600 mb-1">
                    Locality / Area
                  </label>
                  <select
                    id="locality"
                    value={formData.locality}
                    onChange={(e) => setFormData({ ...formData, locality: e.target.value })}
                    disabled={!formData.ward}
                    className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 disabled:bg-slate-100"
                  >
                    <option value="">Select Locality</option>
                    {availableLocalities.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>

          {/* Password (min 12 chars required) */}
          <PasswordInput
            id="password"
            name="password"
            label="Password"
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            error={errors.password}
            showStrength={true}
            autoComplete="new-password"
            helperText="Minimum 12 characters. Passphrases and special symbols permitted."
          />

          {/* Confirm Password */}
          <PasswordInput
            id="confirmPassword"
            name="confirmPassword"
            label="Confirm Password"
            value={formData.confirmPassword}
            onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
            error={errors.confirmPassword}
            autoComplete="new-password"
          />

          {/* Terms and Privacy Checkbox */}
          <div className="pt-2">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.termsAccepted}
                onChange={(e) => setFormData({ ...formData, termsAccepted: e.target.checked })}
                className="mt-0.5 rounded text-blue-600 focus:ring-blue-500 border-slate-300"
              />
              <span className="text-xs text-slate-600 leading-normal">
                I agree to the{' '}
                <Link to="/terms" target="_blank" className="text-blue-600 hover:underline">
                  Terms of Use
                </Link>{' '}
                and acknowledge the{' '}
                <Link to="/privacy-policy" target="_blank" className="text-blue-600 hover:underline">
                  Privacy Policy
                </Link>
                .
              </span>
            </label>
            {errors.terms && <p className="text-xs text-rose-600 mt-1">{errors.terms}</p>}
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-blue-500/20 transition-all cursor-pointer mt-4"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Creating Account...</span>
              </>
            ) : (
              <span>Create Citizen Account</span>
            )}
          </button>
        </form>
      </AuthCard>
    </div>
  );
}
