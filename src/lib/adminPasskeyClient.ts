"use client";

const LOCAL_PASSKEY_FLAG = "derbys_admin_passkey_id_v1";

function base64UrlToUint8Array(base64url: string): Uint8Array {
  const padded = base64url
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(base64url.length / 4) * 4, "=");
  const binary = window.atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function arrayBufferToBase64Url(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let binary = "";
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return window
    .btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

export function isBiometricSupported(): boolean {
  if (typeof window === "undefined") return false;
  return Boolean(
    window.PublicKeyCredential &&
      navigator.credentials &&
      typeof navigator.credentials.create === "function" &&
      typeof navigator.credentials.get === "function"
  );
}

export function getBiometricLabel(): string {
  if (typeof navigator === "undefined") return "Fingerprint / Face ID";
  const ua = navigator.userAgent || "";
  if (/iPhone|iPad/i.test(ua)) return "Face ID / Touch ID";
  if (/Android/i.test(ua)) return "Fingerprint / Face Unlock";
  if (/Macintosh/i.test(ua)) return "Mac Touch ID";
  if (/Windows/i.test(ua)) return "Windows Hello";
  return "Fingerprint / Face ID";
}

export function detectDeviceName(): string {
  if (typeof navigator === "undefined") return "Trusted Device";
  const ua = navigator.userAgent || "";
  if (/iPhone/i.test(ua)) return "iPhone (Face ID / Touch ID)";
  if (/iPad/i.test(ua)) return "iPad Biometrics";
  if (/Android/i.test(ua)) return "Android Fingerprint";
  if (/Macintosh/i.test(ua)) return "Mac Touch ID";
  if (/Windows/i.test(ua)) return "Windows Hello PC";
  return "Trusted Browser";
}

export function hasLocalDevicePasskey(): boolean {
  try {
    return Boolean(window.localStorage.getItem(LOCAL_PASSKEY_FLAG));
  } catch {
    return false;
  }
}

export function clearLocalDevicePasskey(): void {
  try {
    window.localStorage.removeItem(LOCAL_PASSKEY_FLAG);
  } catch {
    // Ignore
  }
}

export async function registerAdminBiometric(
  authHeaders: Record<string, string>
): Promise<{
  ok: boolean;
  message?: string;
  deviceLabel?: string;
  passkeys?: Array<{
    credentialId: string;
    deviceLabel: string;
    createdAt: string;
    lastUsedAt?: string | null;
  }>;
}> {
  if (!isBiometricSupported()) {
    return {
      ok: false,
      message: "Fingerprint / Face ID is not supported on this browser.",
    };
  }

  try {
    const optRes = await fetch("/api/admin/passkey", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({ action: "register_options" }),
    });
    const optData = await optRes.json();
    if (!optRes.ok || !optData.ok) {
      return {
        ok: false,
        message: optData.error || "Could not start biometric registration.",
      };
    }

    const userId = new Uint8Array(16);
    window.crypto.getRandomValues(userId);

    const credential = (await navigator.credentials.create({
      publicKey: {
        rp: { name: optData.rpName || "Derby's Collection Admin", id: optData.rpId },
        user: {
          id: toArrayBuffer(userId),
          name: "owner@derbyscollection.gh",
          displayName: "Derby's Collection Owner",
        },
        challenge: toArrayBuffer(base64UrlToUint8Array(optData.challenge)),
        pubKeyCredParams: [{ type: "public-key", alg: -7 }], // ES256 P-256
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
          residentKey: "preferred",
        },
        timeout: 60000,
        attestation: "none",
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      return { ok: false, message: "Biometric setup was cancelled." };
    }

    const attResponse = credential.response as AuthenticatorAttestationResponse;
    const spkiBuf =
      typeof attResponse.getPublicKey === "function"
        ? attResponse.getPublicKey()
        : null;

    if (!spkiBuf) {
      return {
        ok: false,
        message:
          "This browser did not expose the WebAuthn public key. Please try Chrome, Safari, or Edge.",
      };
    }

    const credentialId = arrayBufferToBase64Url(credential.rawId);
    const publicKeySpki = arrayBufferToBase64Url(spkiBuf);
    const deviceLabel = detectDeviceName();

    const verRes = await fetch("/api/admin/passkey", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...authHeaders },
      body: JSON.stringify({
        action: "register_verify",
        challengeToken: optData.challengeToken,
        credentialId,
        publicKeySpki,
        deviceLabel,
      }),
    });
    const verData = await verRes.json();
    if (!verRes.ok || !verData.ok) {
      return {
        ok: false,
        message: verData.error || "Could not save biometric key.",
      };
    }

    try {
      window.localStorage.setItem(LOCAL_PASSKEY_FLAG, credentialId);
    } catch {
      // Ignore
    }

    return {
      ok: true,
      deviceLabel,
      passkeys: verData.passkeys || [],
    };
  } catch (err) {
    const e = err as Error;
    if (e?.name === "NotAllowedError") {
      return { ok: false, message: "Fingerprint / Face ID prompt cancelled." };
    }
    return {
      ok: false,
      message: e?.message || "Could not register Fingerprint / Face ID.",
    };
  }
}

export async function loginWithAdminBiometric(): Promise<{
  ok: boolean;
  sessionToken?: string;
  deviceLabel?: string;
  message?: string;
}> {
  if (!isBiometricSupported()) {
    return {
      ok: false,
      message: "Fingerprint / Face ID is not supported on this browser.",
    };
  }

  try {
    const optRes = await fetch("/api/admin/passkey", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "login_options" }),
    });
    const optData = await optRes.json();
    if (!optRes.ok || !optData.ok) {
      return {
        ok: false,
        message:
          optData.error ||
          "Sign in with your PIN once, then enable Fingerprint / Face ID in Settings.",
      };
    }

    const allowCredentials: PublicKeyCredentialDescriptor[] = (
      optData.allowCredentialIds || []
    ).map((id: string) => ({
      id: toArrayBuffer(base64UrlToUint8Array(id)),
      type: "public-key",
    }));

    const assertion = (await navigator.credentials.get({
      publicKey: {
        rpId: optData.rpId,
        challenge: toArrayBuffer(base64UrlToUint8Array(optData.challenge)),
        allowCredentials,
        userVerification: "required",
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!assertion) {
      return { ok: false, message: "Biometric unlock cancelled." };
    }

    const assertRes = assertion.response as AuthenticatorAssertionResponse;
    const verRes = await fetch("/api/admin/passkey", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "login_verify",
        challengeToken: optData.challengeToken,
        credentialId: arrayBufferToBase64Url(assertion.rawId),
        authenticatorData: arrayBufferToBase64Url(assertRes.authenticatorData),
        clientDataJSON: arrayBufferToBase64Url(assertRes.clientDataJSON),
        signature: arrayBufferToBase64Url(assertRes.signature),
      }),
    });
    const verData = await verRes.json();
    if (!verRes.ok || !verData.ok || !verData.sessionToken) {
      return {
        ok: false,
        message: verData.error || "Biometric sign-in failed. Use your PIN.",
      };
    }

    return {
      ok: true,
      sessionToken: verData.sessionToken,
      deviceLabel: verData.deviceLabel,
    };
  } catch (err) {
    const e = err as Error;
    if (e?.name === "NotAllowedError") {
      return {
        ok: false,
        message: "Fingerprint / Face ID cancelled — tap again or use your PIN.",
      };
    }
    return {
      ok: false,
      message: e?.message || "Biometric unlock failed.",
    };
  }
}
