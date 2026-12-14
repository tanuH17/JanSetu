import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured, supabaseConfigErrors } from '../lib/supabase';
import { normalizeEmail } from '../lib/validation';
import { publicAuthErrorMessage } from '../lib/authErrors';

const AuthContext = createContext(null);

const PROFILE_BASE_SELECT = `
  id,
  full_name,
  phone_number,
  role,
  state,
  district,
  constituency,
  department_id,
  designation,
  bio,
  avatar_url,
  preferences,
  deactivation_requested,
  is_verified,
  created_at,
  updated_at,
  departments:department_id (
    id,
    name,
    code,
    jurisdiction
  )
`;

const PROFILE_SELECT = `
  id,
  full_name,
  first_name,
  last_name,
  phone_number,
  role,
  state,
  district,
  constituency,
  ward,
  locality,
  department_id,
  designation,
  bio,
  avatar_url,
  preferences,
  deactivation_requested,
  is_verified,
  created_at,
  updated_at,
  departments:department_id (
    id,
    name,
    code,
    jurisdiction
  )
`;

// eslint-disable-next-line react-refresh/only-export-components
export function getAvatarStoragePath(urlOrPath) {
  if (!urlOrPath || typeof urlOrPath !== 'string') return null;
  if (urlOrPath.startsWith('data:')) return null;

  // Extract path from public or signed Supabase storage URL
  const match = urlOrPath.match(/\/storage\/v1\/object\/(?:public|sign)\/avatars\/([^?#]+)/);
  if (match) {
    return decodeURIComponent(match[1]);
  }

  // If it's already a relative storage path (e.g. "userId/timestamp.png")
  if (!urlOrPath.startsWith('http://') && !urlOrPath.startsWith('https://')) {
    return urlOrPath.replace(/^avatars\//, '');
  }

  return null;
}

// eslint-disable-next-line react-refresh/only-export-components
export async function resolveAvatarUrl(avatarUrl) {
  if (!avatarUrl || typeof avatarUrl !== 'string') return avatarUrl;
  if (avatarUrl.startsWith('data:')) return avatarUrl;

  const storagePath = getAvatarStoragePath(avatarUrl);
  if (!storagePath || !isSupabaseConfigured) return avatarUrl;

  try {
    // If the storage bucket is private, a signed URL is required to view the image
    const { data, error } = await supabase.storage
      .from('avatars')
      .createSignedUrl(storagePath, 60 * 60 * 24 * 7); // 7 days

    if (!error && data?.signedUrl) {
      return data.signedUrl;
    }
  } catch (err) {
    console.warn('Could not create signed URL for avatar:', err);
  }

  return avatarUrl;
}

async function loadProfile(userId, attempts = 3) {
  let lastError = null;
  let selectCols = PROFILE_SELECT;
  for (let i = 0; i < attempts; i += 1) {
    const { data, error } = await supabase.from('profiles').select(selectCols).eq('id', userId).maybeSingle();
    if (!error && data) {
      if (data.avatar_url) {
        data.avatar_url = await resolveAvatarUrl(data.avatar_url);
      }
      return data;
    }
    if (error && /column .* does not exist/i.test(error.message || '')) {
      selectCols = PROFILE_BASE_SELECT;
    }
    lastError = error;
    await new Promise((resolve) => setTimeout(resolve, 400 * (i + 1)));
  }
  if (lastError) {
    console.warn('Profile fetch failed:', lastError.message);
  }
  return null;
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  const fetchProfile = useCallback(async (userId) => {
    if (!userId || !isSupabaseConfigured) {
      setProfile(null);
      return null;
    }
    const data = await loadProfile(userId);
    setProfile(data);
    return data;
  }, []);

  useEffect(() => {
    let mounted = true;

    async function initializeAuth() {
      if (!isSupabaseConfigured) {
        if (mounted) setLoading(false);
        return;
      }

      try {
        const {
          data: { session: initialSession },
          error,
        } = await supabase.auth.getSession();
        if (error) throw error;
        if (!mounted) return;
        setSession(initialSession);
        setUser(initialSession?.user ?? null);
        if (initialSession?.user) {
          await fetchProfile(initialSession.user.id);
        }
      } catch (err) {
        if (mounted) setAuthError(publicAuthErrorMessage(err));
      } finally {
        if (mounted) setLoading(false);
      }
    }

    initializeAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, currentSession) => {
      if (!mounted) return;
      setSession(currentSession);
      setUser(currentSession?.user ?? null);
      if (currentSession?.user) {
        await fetchProfile(currentSession.user.id);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => {
      mounted = false;
      subscription?.unsubscribe();
    };
  }, [fetchProfile]);

  const signUpCitizen = async ({
    email,
    password,
    firstName,
    lastName,
    fullName,
    phoneNumber,
    state,
    district,
    constituency,
    ward,
    locality,
  }) => {
    setAuthError(null);
    if (!isSupabaseConfigured) {
      return {
        data: null,
        error: { message: 'Supabase credentials are not configured. See the setup notice at the top of the screen.' },
      };
    }

    const cleanFirst = firstName ? firstName.trim().replace(/\s+/g, ' ') : '';
    const cleanLast = lastName ? lastName.trim().replace(/\s+/g, ' ') : '';
    const computedFullName = (fullName || [cleanFirst, cleanLast].filter(Boolean).join(' ')).trim();

    const { data, error } = await supabase.auth.signUp({
      email: normalizeEmail(email),
      password,
      options: {
        data: {
          first_name: cleanFirst || null,
          last_name: cleanLast || null,
          full_name: computedFullName,
          phone_number: phoneNumber ? phoneNumber.trim() : null,
          state: state || 'Uttar Pradesh',
          district: district || 'Lucknow',
          constituency: constituency || null,
          ward: ward || null,
          locality: locality || null,
        },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });

    if (error) {
      if (import.meta.env.DEV) {
        console.error('[JanSetu Auth] signUpCitizen failed:', {
          code: error.code,
          status: error.status,
          message: error.message,
        });
      }
      const message = publicAuthErrorMessage(error, 'signup');
      setAuthError(message);
      return { data: null, error: { message, code: error.code } };
    }

    // Supabase returns a user with empty identities when email already exists and confirmation is enabled
    if (data?.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      const message = 'An account with this email address is already registered. Please sign in or reset your password.';
      setAuthError(message);
      return { data: null, error: { message, code: 'user_already_exists' } };
    }

    // If an active session was issued immediately (email confirmation disabled), verify profile creation
    if (data?.session && data?.user) {
      const createdProfile = await fetchProfile(data.user.id);
      if (!createdProfile) {
        const message =
          'Your authentication account was created, but your citizen profile could not be loaded from the database. Please ensure database migrations are applied and try signing in.';
        setAuthError(message);
        return { data: null, error: { message, code: 'profile_creation_failed' } };
      }
    }

    return { data, error: null };
  };

  const verifyEmailOtp = async ({ email, token }) => {
    if (!isSupabaseConfigured) {
      return { data: null, error: { message: 'Supabase is not configured yet.' } };
    }
    const { data, error } = await supabase.auth.verifyOtp({
      email: normalizeEmail(email),
      token: String(token || '').trim(),
      type: 'signup',
    });
    if (error) {
      return { data: null, error: { message: error.message || 'Invalid or expired verification code.' } };
    }
    return { data, error: null };
  };

  const resendVerificationEmail = async (email) => {
    if (!isSupabaseConfigured) {
      return { error: { message: 'Supabase is not configured yet.' } };
    }
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: normalizeEmail(email),
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (error) {
      return { error: { message: error.message || 'Could not resend verification email.' } };
    }
    return { error: null };
  };

  const signIn = async ({ email, password, expectedRole }) => {
    setAuthError(null);
    if (!isSupabaseConfigured) {
      return {
        data: null,
        error: { message: 'Supabase credentials are not configured. Add them in client/.env.local.' },
      };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizeEmail(email),
      password,
    });

    if (error) {
      const message = publicAuthErrorMessage(error, 'signin');
      setAuthError(message);
      return { data: null, error: { message } };
    }

    const loadedProfile = await fetchProfile(data.user.id);

    if (expectedRole && loadedProfile?.role !== expectedRole) {
      await supabase.auth.signOut();
      setSession(null);
      setUser(null);
      setProfile(null);
      const message =
        'This portal is reserved for authorized accounts. Signing in here does not grant extra permissions.';
      setAuthError(message);
      return { data: null, error: { message } };
    }

    if (expectedRole && !loadedProfile) {
      await supabase.auth.signOut();
      setSession(null);
      setUser(null);
      setProfile(null);
      const message = 'Your account profile could not be verified. Contact a project administrator.';
      return { data: null, error: { message } };
    }

    return { data, profile: loadedProfile, error: null };
  };

  const signOut = async () => {
    try {
      await supabase.auth.signOut();
    } finally {
      setSession(null);
      setUser(null);
      setProfile(null);
      setAuthError(null);
    }
  };

  const requestPasswordReset = async (email) => {
    if (!isSupabaseConfigured) {
      return { data: null, error: { message: 'Supabase is not configured yet.' } };
    }
    return supabase.auth.resetPasswordForEmail(normalizeEmail(email), {
      redirectTo: `${window.location.origin}/auth/callback?type=recovery`,
    });
  };

  const updateUserPassword = async (newPassword) => {
    if (!isSupabaseConfigured) {
      return { data: null, error: { message: 'Supabase is not configured yet.' } };
    }
    const { data, error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      return { data: null, error: { message: publicAuthErrorMessage(error, 'reset') } };
    }
    return { data, error: null };
  };

  const refreshProfile = async () => {
    if (user) return fetchProfile(user.id);
    return null;
  };

  const value = {
    session,
    user,
    profile,
    loading,
    authError,
    isConfigured: isSupabaseConfigured,
    configErrors: supabaseConfigErrors,
    signUpCitizen,
    verifyEmailOtp,
    resendVerificationEmail,
    signIn,
    signOut,
    requestPasswordReset,
    updateUserPassword,
    refreshProfile,
    role: profile?.role ?? null,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
