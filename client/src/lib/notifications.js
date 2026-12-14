import { supabase, isSupabaseConfigured } from './supabase';

/**
 * Triggers the Supabase Edge Function `send-complaint-notification` to dispatch
 * external Email (Resend) and SMS (Twilio) notifications for a complaint event.
 * Never throws or blocks the primary UI workflow if external providers are unconfigured.
 */
export async function triggerExternalComplaintNotification(complaintId) {
  if (!isSupabaseConfigured || !complaintId) return null;
  try {
    const { data, error } = await supabase.functions.invoke('send-complaint-notification', {
      body: { complaintId },
    });
    if (error) {
      console.warn('External notification dispatch notice:', error.message);
      return null;
    }
    return data;
  } catch (err) {
    console.warn('External notification dispatch skipped:', err?.message || err);
    return null;
  }
}
