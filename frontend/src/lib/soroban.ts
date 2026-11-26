// ══════════════════════════════════════════════════════════════════════
//  Helper para hablar con contratos Soroban desde el navegador, usando el
//  `contract.Client` de alto nivel de @stellar/stellar-sdk (v17): arma,
//  simula y (si hace falta) firma y envia la transaccion automaticamente,
//  leyendo el spec del contrato directamente desde su .wasm ya publicado.
//
//  Verificado contra el paquete publicado en npm el 25/08/2026. Si una
//  version mayor de @stellar/stellar-sdk cambia esta API, revisa la doc:
//  https://developers.stellar.org/docs/build/guides/transactions/invoke-contract-tx-sdk
// ══════════════════════════════════════════════════════════════════════
import { contract, Networks } from "@stellar/stellar-sdk";
import { signTransaction as varialSignTransaction } from "@stellar/varial-sdk";

const RPC_URL = "https://soroban-testnet.stellar.org";
export const NETWORK_PASSPHRASE = Networks.TESTNET;

/**
 * Firma un XDR con Varial. El SDK devuelve `{ error }` en vez de lanzar,
 * asi que lo convertimos en excepcion para que contract.Client (y la UI)
 * se enteren si el usuario rechazo la firma.
 */
export async function signWithVarial(
  xdr: string,
  opts?: { networkPassphrase?: string; address?: string }
) {
  const res = await varialSignTransaction(xdr, {
    networkPassphrase: opts?.networkPassphrase ?? NETWORK_PASSPHRASE,
    address: opts?.address,
  });
  if (res.error) throw new Error(res.error.message || "Varial no firmo la transaccion.");
  return { signedTxXdr: res.signedTxXdr, signerAddress: res.signerAddress };
}

/** Forma minima de lo que devuelve cada metodo del Client (result + signAndSend). */
export interface AssembledCall<T> {
  result: T;
  signAndSend: () => Promise<{ result: T }>;
}

export async function getContractClient<T = unknown>(
  contractId: string,
  publicKey: string | null
) {
  return contract.Client.from<T>({
    contractId,
    networkPassphrase: NETWORK_PASSPHRASE,
    rpcUrl: RPC_URL,
    publicKey: publicKey ?? undefined,
    signTransaction: (xdr, opts) => signWithVarial(xdr, opts),
  });
}

/** Carga saldo de prueba (XLM de Testnet) en una cuenta, usando Friendbot. */
export async function fundWithFriendbot(publicKey: string) {
  const response = await fetch(
    `https://friendbot.stellar.org/?addr=${encodeURIComponent(publicKey)}`
  );
  if (!response.ok) {
    throw new Error(
      "No pudimos cargar saldo de prueba en esta cuenta (puede que ya tenga saldo)."
    );
  }
}
