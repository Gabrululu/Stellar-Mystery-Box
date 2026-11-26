// ══════════════════════════════════════════════════════════════════════
//  Conexion con la billetera Varial via @stellar/varial-sdk.
//
//  Varial es la billetera de navegador de Stellar (antes llamada
//  Freighter). Su SDK (antes @stellar/freighter-api) habla directo con la
//  extension, sin intermediarios. Cada funcion devuelve un objeto con un
//  campo `error` opcional: hay que revisarlo, no lanza excepciones.
//
//  Verificado contra @stellar/varial-sdk 7.0.0 (npm, 26/11/2026) y la guia
//  oficial https://skills.stellar.org/skills/dapp/SKILL.md
//  Documentacion de Varial: https://docs.varialwallet.com/
// ══════════════════════════════════════════════════════════════════════
import { useCallback, useEffect, useState } from "react";
import {
  isConnected,
  getAddress,
  requestAccess,
  getNetwork,
  disconnect as disconnectVarial,
} from "@stellar/varial-sdk";
import { fundWithFriendbot, NETWORK_PASSPHRASE, signWithVarial } from "../lib/soroban";

const NOT_INSTALLED_MESSAGE =
  "No encontramos la extension Varial en tu navegador. Instalala desde https://varialwallet.com y recarga la pagina.";

const WRONG_NETWORK_MESSAGE =
  "Tu billetera Varial no esta en Testnet. Cambia la red a Testnet en la configuracion de Varial y vuelve a conectar.";

/** Varial solo es util si esta en la misma red que la app (Testnet). */
async function assertTestnet() {
  const network = await getNetwork();
  if (network.error) throw new Error(network.error.message);
  if (network.networkPassphrase !== NETWORK_PASSPHRASE) {
    throw new Error(WRONG_NETWORK_MESSAGE);
  }
}

export function useWallet() {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [funding, setFunding] = useState(false);
  const [fundedMessage, setFundedMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Si la app ya tenia permiso de antes, recuperamos la cuenta sin
    // abrir ningun popup. getAddress devuelve "" si no hay permiso.
    (async () => {
      const installed = await isConnected();
      if (installed.error || !installed.isConnected) return;
      const existing = await getAddress();
      if (!existing.error && existing.address) setAddress(existing.address);
    })().catch(() => {
      /* nadie conectado todavia, no pasa nada */
    });
  }, []);

  const connect = useCallback(async () => {
    setError(null);
    setConnecting(true);
    try {
      const installed = await isConnected();
      if (installed.error || !installed.isConnected) {
        throw new Error(NOT_INSTALLED_MESSAGE);
      }
      const access = await requestAccess();
      if (access.error) throw new Error(access.error.message);
      if (!access.address) throw new Error("Varial no compartio ninguna cuenta.");
      await assertTestnet();
      setAddress(access.address);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No pudimos conectar tu billetera. Revisa que tengas instalada la extension Varial en tu navegador."
      );
    } finally {
      setConnecting(false);
    }
  }, []);

  const disconnect = useCallback(async () => {
    // Le pedimos a Varial que olvide el permiso de este sitio. Aunque falle,
    // la app igual deja de mostrar la cuenta.
    await disconnectVarial().catch(() => undefined);
    setAddress(null);
  }, []);

  const fund = useCallback(async () => {
    if (!address) return;
    setFunding(true);
    setError(null);
    setFundedMessage(null);
    try {
      await fundWithFriendbot(address);
      setFundedMessage("Saldo de prueba cargado en tu billetera.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No pudimos cargar el saldo de prueba. Intenta de nuevo en unos segundos."
      );
    } finally {
      setFunding(false);
    }
  }, [address]);

  const signTransaction = useCallback(
    async (xdr: string) => {
      if (!address) throw new Error("Conecta tu billetera primero");
      const { signedTxXdr } = await signWithVarial(xdr, { address });
      return signedTxXdr;
    },
    [address]
  );

  return {
    address,
    connecting,
    funding,
    fundedMessage,
    error,
    connect,
    disconnect,
    fund,
    signTransaction,
  };
}
