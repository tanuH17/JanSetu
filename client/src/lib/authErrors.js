/**
 * Maps Supabase Auth and profile database errors to clear, actionable user-facing messages.
 * Avoids exposing secrets, stack traces, or sensitive internals.
 */

export function publicAuthErrorMessage(error, context = 'generic') {
  const raw = typeof error === 'string' ? error : error?.message || '';
  const code = typeof error === 'object' && error?.code ? String(error.code).toLowerCase() : '';
  const message = raw.toLowerCase();

  // Network / connectivity errors
  if (
    message.includes('failed to fetch') ||
    message.includes('networkerror') ||
    message.includes('network request failed') ||
    message.includes('load failed')
  ) {
    return 'Network error: Unable to reach the authentication server. Please check your internet connection and try again.';
  }

  // Email not confirmed on sign-in
  if (code === 'email_not_confirmed' || message.includes('email not confirmed')) {
    return 'Please confirm your email address before signing in. Check your inbox for a verification link or code.';
  }

  // Rate limits & security cooldowns
  if (
    code === 'over_email_send_rate_limit' ||
    code === 'over_request_rate_limit' ||
    message.includes('rate limit') ||
    message.includes('only request this after') ||
    message.includes('too many requests')
  ) {
    return 'Too many registration or verification attempts. Please wait a few minutes and try again.';
  }

  if (context === 'signup') {
    if (
      code === 'user_already_exists' ||
      code === 'email_exists' ||
      message.includes('already registered') ||
      message.includes('already been registered') ||
      message.includes('user already exists')
    ) {
      return 'An account with this email address is already registered. Please sign in or reset your password.';
    }

    if (
      code === 'email_address_invalid' ||
      message.includes('invalid email') ||
      (message.includes('email address') && message.includes('invalid'))
    ) {
      return 'Please enter a valid, deliverable email address.';
    }

    if (code === 'weak_password' || message.includes('password')) {
      return raw || 'The password does not meet the security requirements.';
    }

    if (
      message.includes('error sending confirmation email') ||
      message.includes('sending confirmation') ||
      message.includes('smtp')
    ) {
      return 'Verification email could not be sent right now (email service or rate limit reached). Please try again in a few minutes.';
    }

    if (
      code === 'unexpected_failure' ||
      message.includes('database error saving new user') ||
      message.includes('violates') ||
      message.includes('null value in column')
    ) {
      return 'Account profile could not be created in the database. Please ensure all database migrations are applied and try again.';
    }

    if (code === 'signup_disabled' || message.includes('signups not allowed')) {
      return 'New citizen registrations are currently disabled by the administrator.';
    }

    if (import.meta.env.DEV && raw) {
      return `Registration failed: ${raw}`;
    }

    return 'Registration could not be completed. Please verify your details and try again.';
  }

  if (context === 'signin') {
    if (message.includes('access denied') || message.includes('required role')) {
      return 'This portal is reserved for authorized accounts. Signing in here does not grant extra permissions.';
    }
    if (code === 'invalid_credentials' || message.includes('invalid login credentials')) {
      return 'Incorrect email or password. Please check your credentials and try again.';
    }
    return 'Unable to sign in. Check your email, password, and that you are using the correct portal.';
  }

  if (context === 'reset') {
    return 'The password could not be updated. The reset link may have expired. Request a new one.';
  }

  return 'Something went wrong. Please try again.';
}
