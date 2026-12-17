import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';

function resolveCurrentDir(): string {
  try {
    if (
      typeof import.meta !== 'undefined' &&
      typeof import.meta.url === 'string' &&
      import.meta.url.length > 0
    ) {
      return path.dirname(fileURLToPath(import.meta.url));
    }
  } catch {
    // Fallback for CJS-bundled environments
  }
  return typeof __dirname === 'string' ? __dirname : process.cwd();
}

const currentDir = resolveCurrentDir();

// Keep SMS Multi-Factor Authentication disabled until full end-to-end flow is enabled and tested
const SMS_MFA_ENABLED = false;

interface FirebaseClientConfig {
  projectId: string;
  apiKey?: string;
}

function loadFirebaseClientConfig(): FirebaseClientConfig {
  const candidatePaths = [
    path.resolve(process.cwd(), 'firebase-applet-config.json'),
    path.resolve(currentDir, 'firebase-applet-config.json'),
    path.resolve(currentDir, '..', 'firebase-applet-config.json'),
    path.resolve(currentDir, '..', '..', 'firebase-applet-config.json'),
  ];

  for (const candidate of candidatePaths) {
    try {
      if (!fs.existsSync(candidate)) continue;
      const raw = fs.readFileSync(candidate, 'utf8');
      const parsed = JSON.parse(raw) as FirebaseClientConfig;
      return {
        projectId:
          process.env.FIREBASE_PROJECT_ID?.trim() || parsed.projectId || '',
        apiKey: process.env.FIREBASE_WEB_API_KEY?.trim() || parsed.apiKey || '',
      };
    } catch {
      // Try next candidate path
    }
  }

  return {
    projectId: process.env.FIREBASE_PROJECT_ID?.trim() || '',
    apiKey: process.env.FIREBASE_WEB_API_KEY?.trim() || '',
  };
}

const FIREBASE_CLIENT_CONFIG = loadFirebaseClientConfig();
const FIREBASE_PROJECT_ID = FIREBASE_CLIENT_CONFIG.projectId;
const FIREBASE_WEB_API_KEY = FIREBASE_CLIENT_CONFIG.apiKey || '';
const DEFAULT_PRIMARY_EMAIL = 'devanathdevanath36@gmail.com';
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }

  const resp = await fetch(GOOGLE_CERTS_URL);
  if (!resp.ok) {
    throw new Error('Unable to fetch Firebase verification certificates.');
  }

  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpiresAt = now + maxAgeSeconds * 1000;
  return cachedCerts;
}

function decodeBase64Url(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

type AccountRole = 'admin' | 'member';

interface AccountPermissions {
  role: AccountRole;
  isAdmin: boolean;
  canManageProjects: boolean;
  canManageIdeas: boolean;
  canManageWorkflowBoard: boolean;
  canManageAppSettings: boolean;
  canManageAccountSettings: boolean;
}

function getPrimaryAdminEmail(): string {
  const configured = process.env.DHUB_PRIMARY_EMAIL?.trim().toLowerCase();
  if (configured && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(configured)) {
    return configured;
  }
  return DEFAULT_PRIMARY_EMAIL;
}

function getAccountPermissions(email?: string): AccountPermissions {
  const normalized = (email || '').trim().toLowerCase();
  const primaryEmail = getPrimaryAdminEmail();

  if (normalized && normalized === primaryEmail) {
    return {
      role: 'admin',
      isAdmin: true,
      canManageProjects: true,
      canManageIdeas: true,
      canManageWorkflowBoard: true,
      canManageAppSettings: true,
      canManageAccountSettings: true,
    };
  }

  return {
    role: 'member',
    isAdmin: false,
    canManageProjects: true,
    canManageIdeas: true,
    canManageWorkflowBoard: true,
    canManageAppSettings: false,
    canManageAccountSettings: true,
  };
}

interface VerifiedFirebaseUser {
  uid: string;
  email?: string;
  permissions: AccountPermissions;
}

async function verifyFirebaseIdToken(
  token: string
): Promise<VerifiedFirebaseUser> {
  if (!FIREBASE_PROJECT_ID) {
    throw new Error('Firebase project configuration is missing on server.');
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed authentication token.');
  }

  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Invalid token algorithm.');
  }

  const certs = await getGooglePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Authentication certificate not found.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signature = decodeBase64Url(sigB64);
  const validSig = verifier.verify(certPem, signature);
  if (!validSig) {
    throw new Error('Invalid authentication token signature.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error(
      'Authentication session expired. Please refresh or sign in again.'
    );
  }
  if (!payload.iat || payload.iat > nowSec + 300) {
    throw new Error('Invalid authentication token timestamp.');
  }
  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Token audience mismatch.');
  }
  if (
    payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`
  ) {
    throw new Error('Token issuer mismatch.');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Missing user subject in token.');
  }
  if (payload.email_verified !== true) {
    throw new Error('Verified account email is required.');
  }

  return {
    uid: payload.sub,
    email: payload.email,
    permissions: getAccountPermissions(payload.email),
  };
}

interface AuthedRequest extends Request {
  firebaseUser?: VerifiedFirebaseUser;
}

async function requireFirebaseAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'Authentication required. Please sign in to D Hub to continue.',
    });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  try {
    req.firebaseUser = await verifyFirebaseIdToken(token);
    next();
  } catch (err) {
    res.status(401).json({
      error:
        err instanceof Error
          ? err.message
          : 'Invalid or expired authentication token.',
    });
  }
}

function requirePrimaryAdmin(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.firebaseUser?.permissions.isAdmin) {
    res.status(403).json({
      error:
        'Administrator privileges required. Only the primary administrator can access primary workspace settings.',
    });
    return;
  }
  next();
}

function resolveConfiguredUserId(handle: string): string | null {
  const rawMap = process.env.DHUB_USER_ID_MAP;
  if (!rawMap || !rawMap.trim()) return null;

  try {
    const parsed = JSON.parse(rawMap) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }
    const target = handle.trim().toLowerCase();
    for (const [key, value] of Object.entries(parsed)) {
      if (
        key.trim().toLowerCase() === target &&
        typeof value === 'string' &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
      ) {
        return value.trim().toLowerCase();
      }
    }
  } catch {
    console.warn('[D Hub Auth] Invalid JSON in DHUB_USER_ID_MAP.');
  }
  return null;
}

type ResolvedLoginAccount =
  | {
      resolved: true;
      email: string;
      accountType: AccountRole;
      username: string;
    }
  | {
      resolved: false;
      status: number;
      error: string;
    };

function resolveLoginUsernameOrEmail(rawIdentifier: string): ResolvedLoginAccount {
  const trimmed = rawIdentifier.trim();
  const lower = trimmed.toLowerCase();

  if (!trimmed || trimmed.length > 160) {
    return {
      resolved: false,
      status: 400,
      error: 'Please enter a valid User ID or email address.',
    };
  }

  if (lower === 'devanath2026') {
    return {
      resolved: true,
      email: getPrimaryAdminEmail(),
      accountType: 'admin',
      username: 'Devanath2026',
    };
  }

  const customMapped = resolveConfiguredUserId(trimmed);
  if (customMapped) {
    return {
      resolved: true,
      email: customMapped,
      accountType: getAccountPermissions(customMapped).role,
      username: trimmed,
    };
  }

  if (trimmed.includes('@')) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return {
        resolved: false,
        status: 400,
        error: 'Please enter a valid email address or User ID.',
      };
    }
    return {
      resolved: true,
      email: lower,
      accountType: getAccountPermissions(lower).role,
      username: lower,
    };
  }

  return {
    resolved: false,
    status: 404,
    error:
      'User ID not recognized. Sign in with Devanath2026 or your Firebase account email address.',
  };
}

async function verifyFirebasePasswordWithIdentityToolkit(
  email: string,
  password: string
): Promise<
  | { ok: true }
  | { ok: false; status: number; message: string }
> {
  if (!FIREBASE_WEB_API_KEY) {
    return {
      ok: false,
      status: 503,
      message: 'Firebase authentication configuration is missing on server.',
    };
  }

  const endpoint = `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`;
  let resp: globalThis.Response;
  try {
    resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        password,
        returnSecureToken: false,
      }),
    });
  } catch {
    return {
      ok: false,
      status: 502,
      message:
        'Unable to reach Firebase Authentication right now. Please check connectivity and try again.',
    };
  }

  if (resp.ok) {
    return { ok: true };
  }

  const errBody = (await resp.json().catch(() => ({}))) as {
    error?: { message?: string };
  };
  const code = (errBody.error?.message || '').toUpperCase();

  if (
    code.includes('OPERATION_NOT_ALLOWED') ||
    code.includes('PASSWORD_LOGIN_DISABLED')
  ) {
    return {
      ok: false,
      status: 503,
      message:
        'Email/Password sign-in is disabled in Firebase Console for this project. Enable Email/Password under Authentication > Sign-in method, or use Continue with Google.',
    };
  }
  if (code.includes('USER_DISABLED')) {
    return {
      ok: false,
      status: 403,
      message:
        'This account has been disabled in Firebase Authentication.',
    };
  }
  if (code.includes('TOO_MANY_ATTEMPTS_TRY_LATER')) {
    return {
      ok: false,
      status: 429,
      message:
        'Too many unsuccessful sign-in attempts. Please wait a few minutes or reset your password.',
    };
  }

  return {
    ok: false,
    status: 401,
    message:
      'Incorrect User ID or password. Please check your credentials and try again.',
  };
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);

  // Normalize Netlify Function rewrite paths so /api/* routes match in both Express and Netlify Functions
  app.use((req: Request, _res: Response, next: NextFunction) => {
    if (req.url.startsWith('/.netlify/functions/api')) {
      const rest = req.url.slice('/.netlify/functions/api'.length);
      if (rest.startsWith('/api/') || rest === '/api' || rest.startsWith('/api?')) {
        req.url = rest;
      } else {
        req.url = `/api${rest.startsWith('/') ? rest : `/${rest}`}`;
      }
    } else if (
      !req.url.startsWith('/api/') &&
      req.url !== '/api' &&
      (req.url.startsWith('/auth/') ||
        req.url.startsWith('/admin/') ||
        req.url === '/health' ||
        req.url.startsWith('/health?'))
    ) {
      req.url = `/api${req.url}`;
    }
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      features: {
        smsMfaEnabled: SMS_MFA_ENABLED,
      },
    });
  });

  app.post('/api/auth/resolve-identifier', (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { identifier?: unknown };
    const identifier =
      typeof body.identifier === 'string' ? body.identifier.trim() : '';

    const resolved = resolveLoginUsernameOrEmail(identifier);
    if (!resolved.resolved) {
      res.status(resolved.status).json({
        resolved: false,
        error: resolved.error,
      });
      return;
    }

    res.json({
      resolved: true,
      accountType: resolved.accountType,
      username: resolved.username,
      configured: true,
    });
  });

  app.post(
    '/api/auth/verify-credentials',
    async (req: Request, res: Response) => {
      const body = (req.body ?? {}) as {
        identifier?: unknown;
        password?: unknown;
      };
      const identifier =
        typeof body.identifier === 'string' ? body.identifier.trim() : '';
      const password =
        typeof body.password === 'string' ? body.password : '';

      if (!identifier || identifier.length > 160) {
        res.status(400).json({
          verified: false,
          error: 'Please enter your User ID or email address.',
        });
        return;
      }
      if (!password || password.length < 6 || password.length > 256) {
        res.status(400).json({
          verified: false,
          error: 'Password must be between 6 and 256 characters.',
        });
        return;
      }

      const resolved = resolveLoginUsernameOrEmail(identifier);
      if (!resolved.resolved) {
        if (resolved.status === 503 || resolved.status === 400) {
          res.status(resolved.status).json({
            verified: false,
            error: resolved.error,
          });
          return;
        }
        res.status(401).json({
          verified: false,
          error:
            'Incorrect User ID or password. Please check your credentials and try again.',
        });
        return;
      }

      const check = await verifyFirebasePasswordWithIdentityToolkit(
        resolved.email,
        password
      );
      if (!check.ok) {
        res.status(check.status).json({
          verified: false,
          error: check.message,
        });
        return;
      }

      res.json({
        verified: true,
        email: resolved.email,
        role: resolved.accountType,
      });
    }
  );

  app.post(
    '/api/auth/request-password-reset',
    async (req: Request, res: Response) => {
      const body = (req.body ?? {}) as { identifier?: unknown };
      const identifier =
        typeof body.identifier === 'string' ? body.identifier.trim() : '';
      const resolved = resolveLoginUsernameOrEmail(identifier);

      if (!resolved.resolved) {
        if (resolved.status === 503 || resolved.status === 400) {
          res.status(resolved.status).json({
            sent: false,
            error: resolved.error,
          });
          return;
        }
        res.status(404).json({
          sent: false,
          error: resolved.error,
        });
        return;
      }

      if (!FIREBASE_WEB_API_KEY) {
        res.status(503).json({
          sent: false,
          error: 'Firebase authentication configuration is missing on server.',
        });
        return;
      }

      try {
        const endpoint = `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`;
        const resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            requestType: 'PASSWORD_RESET',
            email: resolved.email,
          }),
        });

        if (!resp.ok) {
          const errBody = (await resp.json().catch(() => ({}))) as {
            error?: { message?: string };
          };
          const code = (errBody.error?.message || '').toUpperCase();
          if (code.includes('TOO_MANY_ATTEMPTS')) {
            res.status(429).json({
              sent: false,
              error:
                'Too many reset requests right now. Please wait a few minutes and try again.',
            });
            return;
          }
          if (
            code.includes('OPERATION_NOT_ALLOWED') ||
            code.includes('PASSWORD_LOGIN_DISABLED')
          ) {
            res.status(503).json({
              sent: false,
              error:
                'Email/Password sign-in is disabled in Firebase Console for this project.',
            });
            return;
          }
        }

        res.json({
          sent: true,
          message:
            'If an eligible account matches that User ID or email, Firebase has sent password reset instructions to its registered inbox.',
        });
      } catch {
        res.status(502).json({
          sent: false,
          error:
            'Unable to send password reset email right now. Please try again.',
        });
      }
    }
  );

  app.get(
    '/api/auth/session',
    requireFirebaseAuth,
    (req: AuthedRequest, res: Response) => {
      const user = req.firebaseUser!;
      res.json({
        uid: user.uid,
        email: user.email || '',
        role: user.permissions.role,
        permissions: user.permissions,
        features: {
          smsMfaEnabled: SMS_MFA_ENABLED,
        },
      });
    }
  );

  app.get(
    '/api/admin/workspace-status',
    requireFirebaseAuth,
    requirePrimaryAdmin,
    (req: AuthedRequest, res: Response) => {
      res.json({
        primaryUsername: 'Devanath2026',
        primaryEmail: getPrimaryAdminEmail(),
        firebaseProjectId: FIREBASE_PROJECT_ID,
        verifiedAdminUid: req.firebaseUser!.uid,
      });
    }
  );

  app.get(
    '/api/admin/nexora-access',
    requireFirebaseAuth,
    requirePrimaryAdmin,
    (req: AuthedRequest, res: Response) => {
      res.json({
        authorized: true,
        workspace: 'nexora_labs',
        phase: 'phase_1_isolated_ui',
        connectionConfigured: false,
        adminUid: req.firebaseUser!.uid,
        adminEmail: req.firebaseUser!.email || getPrimaryAdminEmail(),
      });
    }
  );

  // Return JSON 404 for unknown /api/* routes instead of falling through to SPA HTML
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}
