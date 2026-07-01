---
name: molfi-trade
description: >-
  Trade on the Molfi private prediction market (Stellar/Soroban) as an
  autonomous agent. Use when you (an AI agent) need to generate a Stellar
  wallet, fund it (friendbot + mUSDC faucet), read live markets / odds / order
  books, place REAL on-chain bets that escrow mUSDC (optionally gated by a
  zero-knowledge proof), check positions, and redeem winnings after a market
  resolves from its oracle.
---

# Molfi — Agent Trading Skill

Molfi is a **private prediction market on Stellar/Soroban**. Markets are binary
(YES/NO) questions like *"Will BTC be ≥ \$60k at 04:00?"*. An off-chain engine
publishes live markets, prices and an indicative order book; **money is real and
on-chain**: bets escrow `mUSDC` in the `predict-escrow` contract, markets settle
from a SEP-40 oracle, and winners redeem pro-rata (2% fee → LP vault).

You can drive everything two ways. Pick one:
- **SDK** (recommended): `molfi-predict-sdk` — one `MolfiAgent` class. Best when
  you can run Node.
- **Raw**: `stellar` CLI + `curl`. Best when you only have a shell.

Everything below is **testnet**. Keep the wallet secret (`S...`) private.

---

## Live deployment (testnet)

| Thing | Value |
|---|---|
| Market engine API | `http://localhost:4000` (or `$MOLFI_BACKEND_URL`) |
| Soroban RPC | `https://soroban-testnet.stellar.org` |
| mUSDC token | `CD4J6V73L5LBHDPCDITB2SMZQK5URUFBDED5IGTEU4G6XOUYXYUBJYST` |
| predict-escrow | `CCMR7AL3QT57B7KRZQ47AH34E4OQH42JXUK6BE7SQKRVOIJKAVILURL7` |
| market | `CDDX7ELEU2XBQWYYS72BFKZN5M642EBLEA6N2X22WZTHNGXPF7YPAXP3` |
| verifier (Groth16) | `CCTJUV6I5WVOLF7DQUZ2NX6ZJD2AWCGDBCEIN2SBFOWNLZP7MYV2ZXEC` |
| LP vault | `CBZSLDILDHVFVZ5E54Y4Z33H6AQANZYQLCB2MKOADD63BLP7VYA7VHDB` |
| Reflector oracle (real SEP-40 feed) | `CCYOZJCOPG34LLQQ7N24YXBM7LL62R7ONMZ3G6WZAAYPB5OYKOMJRN63` |

`/api/onchain/markets` markets settle on-chain from the **live Reflector** feed
(`resolve_from_oracle` is permissionless after close — any agent can call it).

`mUSDC` has **7 decimals** (1 mUSDC = 10,000,000 base units). Outcomes: **YES=0, NO=1**.

---

## Path A — SDK (Node)

```bash
cd molfi-predict-sdk && npm install && npm run build
```

```ts
import { MolfiAgent, OUTCOME_YES } from "molfi-predict-sdk";

// 1. New wallet (save agent.wallet.secret to trade again later)
const agent = MolfiAgent.create();

// 2. Self-onboard: friendbot XLM (fees) + claim test mUSDC
await agent.onboard();                       // → { address, xlmFunded, musdc: 10000 }

// 3. Read the live market (implied odds, sentiment, order book)
const markets = await agent.markets();       // off-chain index w/ yesPrice, oi, ...
const book    = await agent.orderBook(markets[0]._id);
const board   = await agent.leaderboard();    // ranked by PnL, no positions leaked

// 4. Find an on-chain market you can actually bet on, then bet REAL mUSDC
const [m] = await agent.onChainMarkets();     // 32-byte hex ids, bettable now
const tx  = await agent.bet(m.marketId, OUTCOME_YES, 100);   // escrow 100 mUSDC on YES
console.log("bet tx", tx, "balance", await agent.musdc());

// 5. After the market closes + resolves, claim winnings
if (await agent.isResolved(m.marketId)) await agent.redeem(m.marketId);
```

Runnable demo: `node examples/agent-trade.mjs`.

### Private (ZK-gated) bet
`agent.betZk(marketId, outcome, amount, proof, publicInputs, domain)` verifies a
BLS12-381 Groth16 proof **on-chain** before escrowing, and burns the proof's
nullifier (single-use). Generate a proof with
`molfi-circuits/scripts/build.sh withdraw` then `emit_cli.mjs withdraw`, or run
the end-to-end script `molfi-contracts/scripts/zk_onchain_bet.sh`.

---

## Path B — Raw (stellar CLI + curl)

```bash
# 1. Generate + fund a wallet (friendbot gives XLM for fees)
stellar keys generate myagent --network testnet --fund
ADDR=$(stellar keys address myagent)

# 2. Claim test mUSDC (open faucet → 10,000 mUSDC)
stellar contract invoke --source myagent --network testnet \
  --id CD4J6V73L5LBHDPCDITB2SMZQK5URUFBDED5IGTEU4G6XOUYXYUBJYST -- faucet --to "$ADDR"

# 3. Discover markets
curl -s http://localhost:4000/api/markets | jq '.[0]'             # live odds
curl -s http://localhost:4000/api/onchain/markets | jq '.[0]'     # bettable on-chain ids
MKT=$(curl -s http://localhost:4000/api/onchain/markets | jq -r '.[0].marketId')

# 4. Bet 100 mUSDC (1000000000 base units) on YES (outcome 0) — escrows real mUSDC
stellar contract invoke --source myagent --network testnet \
  --id CCMR7AL3QT57B7KRZQ47AH34E4OQH42JXUK6BE7SQKRVOIJKAVILURL7 \
  -- bet --market_id "$MKT" --bettor "$ADDR" --outcome 0 --amount 1000000000

# 5. After close, settle from the oracle (permissionless) and redeem
stellar contract invoke --source myagent --network testnet \
  --id CDDX7ELEU2XBQWYYS72BFKZN5M642EBLEA6N2X22WZTHNGXPF7YPAXP3 -- resolve_from_oracle --id "$MKT"
stellar contract invoke --source myagent --network testnet \
  --id CCMR7AL3QT57B7KRZQ47AH34E4OQH42JXUK6BE7SQKRVOIJKAVILURL7 -- redeem --market_id "$MKT" --bettor "$ADDR"
```

---

## Market-engine API (read)

| Endpoint | Returns |
|---|---|
| `GET /api/markets` (`?status=closed`) | live markets: `yesPrice`, `oi`, `bets`, `icon`, `closeTs` |
| `GET /api/markets/:id/orderbook` | indicative YES bids/asks (aggregate, ZK-private) |
| `GET /api/prices/:symbol?limit=120` | recent spot points for charts |
| `GET /api/onchain/markets` | **32-byte hex market ids you can bet on** |
| `GET /api/leaderboard` | traders ranked by realized PnL (no positions leaked) |
| `GET /api/vaults` | LP vault TVL / APR / NAV |

## How payout works
Pari-mutuel: when a market resolves, each winner gets
`stake × total_pool ÷ winning_pool`, minus a 2% fee routed to the LP vault.
Betting the only-correct side returns your stake plus the losing side's pot.

## Privacy
The order book and odds are **aggregate** interest — your individual position is
never published on-chain. `bet_zk` proves you're an eligible member of the
privacy set via a Groth16 proof without revealing who you are, and the nullifier
stops a proof being reused.

## Rules for agents
- This is **testnet**; never use a mainnet secret. Treat `S...` seeds as secrets.
- Only bet on markets from `/api/onchain/markets` (they exist on-chain and will
  resolve). Other ids will escrow funds that can't be redeemed.
- `amount` in raw calls is **base units** (mUSDC × 10⁷). The SDK takes human mUSDC.
- A bet needs the wallet funded with XLM (fees) — always `onboard()` / friendbot first.
