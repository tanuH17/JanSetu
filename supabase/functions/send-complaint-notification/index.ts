// Supabase Edge Function: send-complaint-notification
// Dispatches real Email (Resend) and SMS (Twilio) notifications for complaint status updates.
// Secrets are read strictly from Supabase Edge Function environment variables:
//   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY
//   APP_BASE_URL (e.g. https://jansetu.example.com)
//   RESEND_API_KEY, EMAIL_FROM
//   TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_FROM_NUMBER

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function formatStatusLabel(status: string): string {
  return (status || 'updated')
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function normalizePhoneForSms(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const digits = phone.replace(/[^\d+]/g, '');
  if (!digits) return null;
  if (digits.startsWith('+')) return digits;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: 'Supabase environment variables are not configured.' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'Missing Authorization header.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify caller identity using the caller's JWT
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user: caller },
      error: authErr,
    } = await userClient.auth.getUser();

    if (authErr || !caller) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized caller.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json();
    const complaintId = body?.complaintId;
    if (!complaintId || typeof complaintId !== 'string') {
      return new Response(
        JSON.stringify({ error: 'complaintId is required.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);

    // Fetch complaint + citizen profile
    const { data: complaint, error: compErr } = await adminClient
      .from('complaints')
      .select('id, tracking_id, title, status, resolution_notes, rejection_reason, citizen_id, department_id, updated_at')
      .eq('id', complaintId)
      .single();

    if (compErr || !complaint) {
      return new Response(
        JSON.stringify({ error: 'Complaint not found.' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify caller is authorized (complaint owner, representative, department official, or admin)
    const { data: callerProfile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', caller.id)
      .single();

    const allowedRoles = ['representative', 'department_official', 'admin'];
    if (complaint.citizen_id !== caller.id && !allowedRoles.includes(callerProfile?.role)) {
      return new Response(
        JSON.stringify({ error: 'Forbidden for this complaint.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch citizen profile and auth email
    const { data: citizenProfile } = await adminClient
      .from('profiles')
      .select('full_name, phone_number, preferences')
      .eq('id', complaint.citizen_id)
      .single();

    const { data: authUserData } = await adminClient.auth.admin.getUserById(complaint.citizen_id);
    const citizenEmail = authUserData?.user?.email || null;
    const citizenPhone = normalizePhoneForSms(citizenProfile?.phone_number);

    // Find latest notification for this citizen & complaint for deduplication
    const { data: latestNotif } = await adminClient
      .from('notifications')
      .select('id, created_at')
      .eq('user_id', complaint.citizen_id)
      .ilike('link', `%${complaint.id}%`)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    const notificationId = latestNotif?.id || null;
    const appBaseUrl = (Deno.env.get('APP_BASE_URL') || req.headers.get('origin') || 'https://jansetu.app').replace(/\/+$/, '');
    const deepLink = `${appBaseUrl}/citizen/dashboard?complaintId=${complaint.id}`;
    const trackingId = complaint.tracking_id || complaint.id.slice(0, 8);
    const statusLabel = formatStatusLabel(complaint.status);
    const timestampStr = new Date(complaint.updated_at || Date.now()).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
    });

    const remarksText =
      complaint.status === 'rejected' && complaint.rejection_reason
        ? `Rejection Reason: ${complaint.rejection_reason}${complaint.resolution_notes ? ` (${complaint.resolution_notes})` : ''}`
        : complaint.resolution_notes
        ? `Remarks: ${complaint.resolution_notes}`
        : '';

    const results: Record<string, { status: string; detail?: string }> = {};

    // ---------------- EMAIL VIA RESEND ----------------
    const resendKey = Deno.env.get('RESEND_API_KEY');
    const emailFrom = Deno.env.get('EMAIL_FROM') || 'JanSetu Civic Portal <no-reply@jansetu.app>';

    if (!citizenEmail) {
      results.email = { status: 'skipped_unconfigured', detail: 'Citizen email not available.' };
    } else if (!resendKey) {
      results.email = { status: 'skipped_unconfigured', detail: 'RESEND_API_KEY is not configured.' };
      if (notificationId) {
        await adminClient.from('notification_deliveries').upsert(
          {
            notification_id: notificationId,
            complaint_id: complaint.id,
            user_id: complaint.citizen_id,
            channel: 'email',
            recipient: citizenEmail,
            provider: 'resend',
            status: 'skipped_unconfigured',
            error_message: 'RESEND_API_KEY is not configured in Edge Function secrets.',
          },
          { onConflict: 'notification_id,channel' }
        );
      }
    } else {
      // Check duplicate
      const { data: existingEmail } = notificationId
        ? await adminClient
            .from('notification_deliveries')
            .select('id, status')
            .eq('notification_id', notificationId)
            .eq('channel', 'email')
            .eq('status', 'sent')
            .maybeSingle()
        : { data: null };

      if (existingEmail) {
        results.email = { status: 'already_sent' };
      } else {
        const subject = `[JanSetu ${trackingId}] Complaint ${statusLabel}: ${complaint.title}`;
        const html = `
          <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #0f172a;">
            <h2 style="color: #1d4ed8;">JanSetu Grievance Update</h2>
            <p>Hello ${citizenProfile?.full_name || 'Citizen'},</p>
            <p>Your complaint status has been updated:</p>
            <ul>
              <li><strong>Tracking ID:</strong> ${trackingId}</li>
              <li><strong>Title:</strong> ${complaint.title}</li>
              <li><strong>Updated Status:</strong> ${statusLabel}</li>
              <li><strong>Updated On:</strong> ${timestampStr}</li>
              ${remarksText ? `<li><strong>Details:</strong> ${remarksText}</li>` : ''}
            </ul>
            <p style="margin-top: 20px;">
              <a href="${deepLink}" style="background: #2563eb; color: #ffffff; padding: 10px 18px; border-radius: 8px; text-decoration: none; font-weight: bold;">
                View Complaint Details
              </a>
            </p>
            <p style="font-size: 12px; color: #64748b; margin-top: 24px;">
              Direct link: <a href="${deepLink}">${deepLink}</a>
            </p>
          </div>
        `;

        const emailRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: emailFrom,
            to: [citizenEmail],
            subject,
            html,
          }),
        });

        const emailJson = await emailRes.json().catch(() => ({}));
        const emailStatus = emailRes.ok ? 'sent' : 'failed';
        results.email = {
          status: emailStatus,
          detail: emailRes.ok ? emailJson?.id : emailJson?.message || `HTTP ${emailRes.status}`,
        };

        if (notificationId) {
          await adminClient.from('notification_deliveries').upsert(
            {
              notification_id: notificationId,
              complaint_id: complaint.id,
              user_id: complaint.citizen_id,
              channel: 'email',
              recipient: citizenEmail,
              provider: 'resend',
              status: emailStatus,
              provider_message_id: emailRes.ok ? emailJson?.id || null : null,
              error_message: emailRes.ok ? null : JSON.stringify(emailJson),
            },
            { onConflict: 'notification_id,channel' }
          );
        }
      }
    }

    // ---------------- SMS VIA TWILIO ----------------
    const twilioSid = Deno.env.get('TWILIO_ACCOUNT_SID');
    const twilioToken = Deno.env.get('TWILIO_AUTH_TOKEN');
    const twilioFrom = Deno.env.get('TWILIO_FROM_NUMBER');

    if (!citizenPhone) {
      results.sms = { status: 'skipped_unconfigured', detail: 'Citizen phone number not provided.' };
    } else if (!twilioSid || !twilioToken || !twilioFrom) {
      results.sms = { status: 'skipped_unconfigured', detail: 'Twilio SMS credentials are not configured.' };
      if (notificationId) {
        await adminClient.from('notification_deliveries').upsert(
          {
            notification_id: notificationId,
            complaint_id: complaint.id,
            user_id: complaint.citizen_id,
            channel: 'sms',
            recipient: citizenPhone,
            provider: 'twilio',
            status: 'skipped_unconfigured',
            error_message: 'TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_FROM_NUMBER not configured.',
          },
          { onConflict: 'notification_id,channel' }
        );
      }
    } else {
      const { data: existingSms } = notificationId
        ? await adminClient
            .from('notification_deliveries')
            .select('id, status')
            .eq('notification_id', notificationId)
            .eq('channel', 'sms')
            .eq('status', 'sent')
            .maybeSingle()
        : { data: null };

      if (existingSms) {
        results.sms = { status: 'already_sent' };
      } else {
        const smsBody = `JanSetu [${trackingId}] "${complaint.title.slice(0, 40)}" is now ${statusLabel}.${remarksText ? ` ${remarksText.slice(0, 80)}` : ''} View: ${deepLink}`;
        const form = new URLSearchParams({
          To: citizenPhone,
          From: twilioFrom,
          Body: smsBody,
        });

        const smsRes = await fetch(
          `https://api.twilio.com/2010-04-01/Accounts/${twilioSid}/Messages.json`,
          {
            method: 'POST',
            headers: {
              Authorization: `Basic ${btoa(`${twilioSid}:${twilioToken}`)}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
            body: form.toString(),
          }
        );

        const smsJson = await smsRes.json().catch(() => ({}));
        const smsStatus = smsRes.ok ? 'sent' : 'failed';
        results.sms = {
          status: smsStatus,
          detail: smsRes.ok ? smsJson?.sid : smsJson?.message || `HTTP ${smsRes.status}`,
        };

        if (notificationId) {
          await adminClient.from('notification_deliveries').upsert(
            {
              notification_id: notificationId,
              complaint_id: complaint.id,
              user_id: complaint.citizen_id,
              channel: 'sms',
              recipient: citizenPhone,
              provider: 'twilio',
              status: smsStatus,
              provider_message_id: smsRes.ok ? smsJson?.sid || null : null,
              error_message: smsRes.ok ? null : JSON.stringify(smsJson),
            },
            { onConflict: 'notification_id,channel' }
          );
        }
      }
    }

    return new Response(
      JSON.stringify({ success: true, complaintId: complaint.id, results }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Notification dispatch failed.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
