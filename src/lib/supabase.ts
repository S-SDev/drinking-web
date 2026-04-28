/**
 * Cliente de Supabase + wrappers para las Edge Functions del sistema de invitaciones.
 *
 * Las Edge Functions estan desplegadas en el proyecto Supabase y hacen de "thin wrapper"
 * sobre funciones SQL (validate_invite_by_code, create_invite, consume_invite_after_signup).
 *
 * Para desarrollo sin backend real, cambia `USE_MOCKS = true` y tendras respuestas fake
 * con los codigos especiales EXPIRED / USED / NOTFOUND.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.PUBLIC_SUPABASE_URL ?? '';
const SUPABASE_ANON_KEY = import.meta.env.PUBLIC_SUPABASE_ANON_KEY ?? '';

// Cambia a true para desarrollar sin backend (Edge Functions stubbed en local).
export const USE_MOCKS = false;

let _client: SupabaseClient | null = null;

export function supabase(): SupabaseClient {
  if (_client) return _client;
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error(
      'Faltan PUBLIC_SUPABASE_URL o PUBLIC_SUPABASE_ANON_KEY. Copia .env.example a .env.'
    );
  }
  _client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false },
  });
  return _client;
}

// ============================================================
// Tipos
// ============================================================

export type ValidateInviteResult =
  | { valid: true; invitedEmail: string; invitedByName: string | null; expiresAt: string }
  | { valid: false; reason: 'not_found' | 'expired' | 'already_used' | 'unknown' };

export type RegisterReason =
  | 'invalid_code'
  | 'invalid_email'
  | 'invalid_name'
  | 'invalid_username'
  | 'username_taken'
  | 'email_taken'
  | 'email_mismatch'
  | 'weak_password'
  | 'signup_failed'
  | 'server_error'
  | 'unknown';

export type RegisterResult =
  | { ok: true; userId: string }
  | { ok: false; reason: RegisterReason; message?: string };

// ============================================================
// validate-invite — llamada al cargar /register?code=XXX
// ============================================================

export async function validateInvite(code: string): Promise<ValidateInviteResult> {
  if (USE_MOCKS) {
    await sleep(400);
    if (code === 'EXPIRED') return { valid: false, reason: 'expired' };
    if (code === 'USED') return { valid: false, reason: 'already_used' };
    if (code === 'NOTFOUND' || code.length < 4) return { valid: false, reason: 'not_found' };
    return {
      valid: true,
      invitedEmail: 'amigo@ejemplo.com',
      invitedByName: 'Alex',
      expiresAt: new Date(Date.now() + 3 * 86_400_000).toISOString(),
    };
  }

  try {
    const { data, error } = await supabase().functions.invoke('validate-invite', {
      body: { code },
    });
    if (error) {
      console.error('validate-invite error:', error);
      return { valid: false, reason: 'unknown' };
    }
    return data as ValidateInviteResult;
  } catch (e) {
    console.error('validate-invite exception:', e);
    return { valid: false, reason: 'unknown' };
  }
}

// ============================================================
// register-with-invite — llamada al enviar el form
// ============================================================

export async function registerWithInvite(params: {
  code: string;
  email: string;
  password: string;
  name: string;
  username: string;
}): Promise<RegisterResult> {
  if (USE_MOCKS) {
    await sleep(900);
    if (params.password.length < 8) {
      return { ok: false, reason: 'weak_password', message: 'Minimo 8 caracteres.' };
    }
    return { ok: true, userId: 'mock-user-uuid' };
  }

  try {
    const { data, error } = await supabase().functions.invoke('register-with-invite', {
      body: params,
    });
    if (error) {
      console.error('register-with-invite error:', error);
      return { ok: false, reason: 'unknown', message: error.message };
    }

    // La Edge Function devuelve { ok: true, user: { id, email, username } }
    // o { ok: false, reason, message? }.
    const raw = data as
      | { ok: true; user: { id: string } }
      | { ok: false; reason: RegisterReason; message?: string };

    if (raw.ok) {
      return { ok: true, userId: raw.user.id };
    }
    return { ok: false, reason: raw.reason, message: raw.message };
  } catch (e: any) {
    console.error('register-with-invite exception:', e);
    return { ok: false, reason: 'unknown', message: e?.message ?? 'Error desconocido' };
  }
}

// ============================================================
// helpers
// ============================================================

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}
