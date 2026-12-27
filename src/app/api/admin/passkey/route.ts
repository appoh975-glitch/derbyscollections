import { NextRequest, NextResponse } from "next/server";
import {
  deleteAdminPasskeyRecord,
  getAdminDb,
  getAdminPasskeyById,
  listAdminPasskeys,
  registerAdminPasskeyRecord,
  touchAdminPasskey,
} from "@/lib/storage";
import {
  ADMIN_SECURITY_HEADERS,
  createAdminSessionToken,
  createWebAuthnChallenge,
  resolveAdminPinFromRequest,
  sealAdminVault,
  unsealAdminVault,
  verifyEs256WebAuthnAssertion,
  verifyWebAuthnChallengeToken,
} from "@/lib/adminSecurity";

export const dynamic = "force-dynamic";

export async function GET() {
  const passkeys = await listAdminPasskeys();
  return NextResponse.json(
    {
      hasPasskeys: passkeys.length > 0,
      count: passkeys.length,
    },
    { headers: ADMIN_SECURITY_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const action = String(body?.action || "");
    const rpId = req.nextUrl.hostname;
    const expectedOrigin = req.nextUrl.origin;

    // 1. REGISTER OPTIONS (requires active admin session / PIN)
    if (action === "register_options") {
      const { pin } = resolveAdminPinFromRequest(req);
      const db = await getAdminDb(pin);
      if (!db) {
        return NextResponse.json(
          { ok: false, error: "Please unlock Admin first." },
          { status: 401, headers: ADMIN_SECURITY_HEADERS }
        );
      }

      const { challenge, challengeToken } = createWebAuthnChallenge();
      const existing = await listAdminPasskeys();
      return NextResponse.json(
        {
          ok: true,
          rpId,
          rpName: "Derby's Collection Admin",
          challenge,
          challengeToken,
          excludeCredentialIds: existing.map((k) => k.credentialId),
        },
        { headers: ADMIN_SECURITY_HEADERS }
      );
    }

    // 2. REGISTER VERIFY & STORE PASSKEY
    if (action === "register_verify") {
      const { pin } = resolveAdminPinFromRequest(req);
      const db = await getAdminDb(pin);
      if (!db) {
        return NextResponse.json(
          { ok: false, error: "Admin session expired. Unlock and try again." },
          { status: 401, headers: ADMIN_SECURITY_HEADERS }
        );
      }

      const validChallenge = verifyWebAuthnChallengeToken(
        String(body?.challengeToken || "")
      );
      if (!validChallenge) {
        return NextResponse.json(
          { ok: false, error: "Biometric setup timed out. Please try again." },
          { status: 400, headers: ADMIN_SECURITY_HEADERS }
        );
      }

      const credentialId = String(body?.credentialId || "").trim();
      const publicKeySpki = String(body?.publicKeySpki || "").trim();
      const deviceLabel = String(body?.deviceLabel || "Trusted Device").slice(
        0,
        80
      );

      if (!credentialId || !publicKeySpki) {
        return NextResponse.json(
          {
            ok: false,
            error: "Device did not return a valid biometric public key.",
          },
          { status: 400, headers: ADMIN_SECURITY_HEADERS }
        );
      }

      const encryptedVault = sealAdminVault(pin);
      const saved = await registerAdminPasskeyRecord({
        pin,
        credentialId,
        publicKeySpki,
        encryptedVault,
        deviceLabel,
      });

      if (!saved.ok) {
        return NextResponse.json(
          { ok: false, error: "Could not save biometric passkey." },
          { status: saved.unauthorized ? 401 : 500, headers: ADMIN_SECURITY_HEADERS }
        );
      }

      const passkeys = await listAdminPasskeys();
      return NextResponse.json(
        { ok: true, credentialId, deviceLabel, passkeys },
        { headers: ADMIN_SECURITY_HEADERS }
      );
    }

    // 3. LOGIN OPTIONS (public — returns challenge + allowed credential IDs)
    if (action === "login_options") {
      const passkeys = await listAdminPasskeys();
      if (passkeys.length === 0) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Unlock with your PIN once first, then turn on Fingerprint / Face ID in Settings → Security.",
          },
          { status: 404, headers: ADMIN_SECURITY_HEADERS }
        );
      }

      const { challenge, challengeToken } = createWebAuthnChallenge();
      return NextResponse.json(
        {
          ok: true,
          rpId,
          challenge,
          challengeToken,
          allowCredentialIds: passkeys.map((k) => k.credentialId),
        },
        { headers: ADMIN_SECURITY_HEADERS }
      );
    }

    // 4. LOGIN VERIFY (cryptographically verifies ES256 hardware biometric signature)
    if (action === "login_verify") {
      const expectedChallenge = verifyWebAuthnChallengeToken(
        String(body?.challengeToken || "")
      );
      if (!expectedChallenge) {
        return NextResponse.json(
          { ok: false, error: "Biometric prompt expired. Tap to try again." },
          { status: 400, headers: ADMIN_SECURITY_HEADERS }
        );
      }

      const credentialId = String(body?.credentialId || "").trim();
      const stored = await getAdminPasskeyById(credentialId);
      if (!stored || !stored.publicKeySpki || !stored.encryptedVault) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "This device passkey is not recognized. Unlock with PIN and re-enable biometrics.",
          },
          { status: 401, headers: ADMIN_SECURITY_HEADERS }
        );
      }

      const check = verifyEs256WebAuthnAssertion({
        publicKeySpkiBase64: stored.publicKeySpki,
        authenticatorDataBase64: String(body?.authenticatorData || ""),
        clientDataJSONBase64: String(body?.clientDataJSON || ""),
        signatureBase64: String(body?.signature || ""),
        expectedChallenge,
        expectedOrigin,
      });

      if (!check.ok) {
        return NextResponse.json(
          { ok: false, error: check.error || "Biometric verification failed." },
          { status: 401, headers: ADMIN_SECURITY_HEADERS }
        );
      }

      const unsealedPin = unsealAdminVault(stored.encryptedVault);
      if (!unsealedPin) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Device passkey needs refresh after server key update. Unlock with PIN and re-enable Fingerprint / Face ID.",
          },
          { status: 401, headers: ADMIN_SECURITY_HEADERS }
        );
      }

      // Confirm PIN is still valid (if owner changed PIN, old passkeys won't bypass!)
      const db = await getAdminDb(unsealedPin);
      if (!db) {
        return NextResponse.json(
          {
            ok: false,
            error:
              "Admin PIN was recently changed. Sign in with your new PIN and re-enable Fingerprint / Face ID.",
          },
          { status: 401, headers: ADMIN_SECURITY_HEADERS }
        );
      }

      await touchAdminPasskey(credentialId);
      const session = createAdminSessionToken(unsealedPin, 12);

      return NextResponse.json(
        {
          ok: true,
          sessionToken: session.token,
          sessionExpiresAt: session.expiresAt,
          deviceLabel: stored.deviceLabel,
        },
        { headers: ADMIN_SECURITY_HEADERS }
      );
    }

    // 5. REVOKE / DELETE PASSKEY (requires active admin session / PIN)
    if (action === "delete") {
      const { pin } = resolveAdminPinFromRequest(req);
      const credentialId = String(body?.credentialId || "").trim();
      const res = await deleteAdminPasskeyRecord(pin, credentialId);
      if (!res.ok) {
        return NextResponse.json(
          { ok: false, error: "Unauthorized" },
          { status: 401, headers: ADMIN_SECURITY_HEADERS }
        );
      }
      const passkeys = await listAdminPasskeys();
      return NextResponse.json(
        { ok: true, passkeys },
        { headers: ADMIN_SECURITY_HEADERS }
      );
    }

    return NextResponse.json(
      { ok: false, error: "Unknown passkey action" },
      { status: 400, headers: ADMIN_SECURITY_HEADERS }
    );
  } catch (err) {
    console.error("Passkey API error:", err);
    return NextResponse.json(
      { ok: false, error: "Biometric service error" },
      { status: 500, headers: ADMIN_SECURITY_HEADERS }
    );
  }
}
