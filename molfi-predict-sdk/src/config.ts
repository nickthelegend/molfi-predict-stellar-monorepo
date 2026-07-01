/**
 * Network + deployed-contract configuration for Molfi on Stellar testnet.
 * Every id is overridable via env so the SDK works against a fresh deployment.
 */
import { Networks } from "@stellar/stellar-sdk";

export interface MolfiContracts {
  musdc: string;
  vault: string;
  verifier: string;
  market: string;
  predictEscrow: string;
  mockOracle: string;
}

export interface MolfiConfig {
  /** Molfi market-engine REST API (auto-rolling markets, prices, leaderboard). */
  backendUrl: string;
  /** Soroban RPC endpoint. */
  rpcUrl: string;
  networkPassphrase: string;
  /** Friendbot, for funding fresh testnet accounts with XLM. */
  friendbotUrl: string;
  /** A funded account used only as the source for read-only simulations. */
  readSource: string;
  /** mUSDC has 7 decimals. */
  musdcDecimals: number;
  contracts: MolfiContracts;
}

const env = (k: string, fallback: string): string =>
  (typeof process !== "undefined" && process.env && process.env[k]) || fallback;

/** Live Molfi testnet configuration (deployed 2026-06-30). */
export const TESTNET: MolfiConfig = {
  backendUrl: env("MOLFI_BACKEND_URL", "http://localhost:4000"),
  rpcUrl: env("MOLFI_RPC_URL", "https://soroban-testnet.stellar.org"),
  networkPassphrase: Networks.TESTNET,
  friendbotUrl: env("MOLFI_FRIENDBOT_URL", "https://friendbot.stellar.org"),
  readSource: env("MOLFI_READ_SOURCE", "GARYSHRXEGDAQ7KVSEILMJDPT5VD5Z6T5G54VV7JRREFKSRBT24HZLYY"),
  musdcDecimals: 7,
  contracts: {
    musdc: env("MOLFI_MUSDC", "CD4J6V73L5LBHDPCDITB2SMZQK5URUFBDED5IGTEU4G6XOUYXYUBJYST"),
    vault: env("MOLFI_VAULT", "CBZSLDILDHVFVZ5E54Y4Z33H6AQANZYQLCB2MKOADD63BLP7VYA7VHDB"),
    verifier: env("MOLFI_VERIFIER", "CCTJUV6I5WVOLF7DQUZ2NX6ZJD2AWCGDBCEIN2SBFOWNLZP7MYV2ZXEC"),
    market: env("MOLFI_MARKET", "CDDX7ELEU2XBQWYYS72BFKZN5M642EBLEA6N2X22WZTHNGXPF7YPAXP3"),
    predictEscrow: env("MOLFI_PREDICT_ESCROW", "CCMR7AL3QT57B7KRZQ47AH34E4OQH42JXUK6BE7SQKRVOIJKAVILURL7"),
    mockOracle: env("MOLFI_MOCK_ORACLE", "CCDFXRXQ3KDIH44QDLRCFE5IFGS3CRINOWR5LMB3GNYJQ3PPE3IRXMQG"),
  },
};

/** mUSDC base units ⇄ human amount (7 decimals). */
export const toBaseUnits = (amount: number, decimals = 7): bigint =>
  BigInt(Math.round(amount * 10 ** decimals));
export const fromBaseUnits = (units: bigint | number, decimals = 7): number =>
  Number(units) / 10 ** decimals;

export const OUTCOME_YES = 0;
export const OUTCOME_NO = 1;
