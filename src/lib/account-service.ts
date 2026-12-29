import { accountClient, DEFAULT_ACCOUNT_SERVICE, importAccountSigner } from '@bitsocial/account-client';

/**
 * The host of the service that keeps accounts (BSIP-26): Forge RPC, as in every Bitsocial app, unless
 * VITE_FORGE_RPC_URL names another one. Undefined with "off" or an invalid address, and then nobody is asked to
 * sign up.
 */
export const getAccountServiceHost = (configured: string | undefined = import.meta.env.VITE_FORGE_RPC_URL): string | undefined => {
  const value = configured?.trim() || DEFAULT_ACCOUNT_SERVICE;
  if (value === 'off') return undefined;
  try {
    return new URL(value.includes('://') ? value : `https://${value}`).host || undefined;
  } catch {
    return undefined;
  }
};

const toBase64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));

const signWithAccountKey = async (privateKey: string, message: string) => {
  const signer = await importAccountSigner(privateKey);
  const signature = await crypto.subtle.sign('Ed25519', signer.key, new TextEncoder().encode(message));
  return { publicKey: signer.publicKey, signature: toBase64(new Uint8Array(signature)) };
};

export const { signUpOnForge, verifyForgeAccount, logInOnForge } = accountClient('wetube', signWithAccountKey);
