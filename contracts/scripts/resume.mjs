import { readFileSync } from "node:fs";
import {
  Account,
  JsonRpcProvider,
  KeyPairSigner
} from "near-api-js";

const provider = new JsonRpcProvider({
  url: process.env.NEAR_RPC_URL ||
    "https://rpc.testnet.fastnear.com"
});

const credentials = JSON.parse(
  readFileSync(
    `${process.env.HOME}/.oddz/keys/ops.oddz.testnet.json`,
    "utf8"
  )
);

const ops = new Account(
  "ops.oddz.testnet",
  provider,
  KeyPairSigner.fromSecretKey(credentials.private_key)
);

const POOLS = "pools.oddz.testnet";
const TOKEN = "tusd.oddz.testnet";
const TGAS = 10n ** 12n;
const D = 1_000_000n;

const sleep = (ms) =>
  new Promise(resolve => setTimeout(resolve, ms));

const ns = (iso) =>
  String(BigInt(Date.parse(iso)) * 1_000_000n);

async function view(method, args = {}) {
  const response = await fetch(
    process.env.NEAR_RPC_URL ||
      "https://rpc.testnet.fastnear.com",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: "oddz",
        method: "query",
        params: {
          request_type: "call_function",
          finality: "final",
          account_id: POOLS,
          method_name: method,
          args_base64: Buffer.from(
            JSON.stringify(args)
          ).toString("base64")
        }
      })
    }
  );

  const data = await response.json();

  if (!response.ok || data.error) {
    throw new Error(JSON.stringify(data));
  }

  return JSON.parse(
    Buffer.from(data.result.result).toString()
  );
}

const MARKETS = [
  [
    "Will Donald Trump publicly mention GTA 6 before February 2027?",
    "wtf",
    ["Yes", "No"],
    "2027-01-31T23:59:00Z",
    [50, 50]
  ],
  [
    "Will a Billboard Hot 100 charting rapper announce retirement before 2027?",
    "hiphop",
    ["Yes", "No"],
    "2026-12-31T23:59:00Z",
    [50, 50]
  ],
  [
    "Will Floyd Mayweather announce another fight by May 2027?",
    "celebrity",
    ["Yes", "No"],
    "2027-05-31T23:59:59Z",
    [50, 50]
  ],
  [
    "Will Druski publicly reveal a romantic relationship by May 2027?",
    "celebrity",
    ["Yes", "No"],
    "2027-05-31T23:59:59Z",
    [50, 50]
  ]
];

console.log("================================");
console.log("ODDZ.today — Resume Deployment");
console.log("================================");

const count = Number(await view("get_market_count"));

await sleep(3000);

const balance = BigInt(
  await view("get_balance", {
    owner: ops.accountId
  })
);

console.log("Existing markets:", count);
console.log("Available tUSD:", Number(balance) / 1e6);

if (count !== 6 || balance !== 400n * D) {
  throw new Error(
    "Unexpected market count or balance. " +
    "Stop and inspect before continuing."
  );
}

for (const [title, category, outcomes, closes, odds] of MARKETS) {

  await sleep(10000);

  console.log("\nCreating:", title);

  const id = String(
    await ops.callFunction({
      contractId: POOLS,
      methodName: "create_market",
      gas: 30n * TGAS,
      args: {
        title,
        category,
        outcomes,
        closes_at: ns(closes)
      }
    })
  );

  console.log("Created market #" + id);

  for (const [i, pct] of odds.entries()) {

    await sleep(10000);

    await ops.callFunction({
      contractId: POOLS,
      methodName: "bet",
      gas: 30n * TGAS,
      args: {
        market_id: id,
        outcome: i,
        amount: String(BigInt(pct) * D)
      }
    });

    console.log(
      "Seeded " + outcomes[i] + ": $" + pct
    );
  }

  console.log(
    "Market #" + id + " completed."
  );
}

await sleep(10000);

console.log("\nFinal market count:",
  await view("get_market_count")
);

console.log("\n================================");
console.log("ODDZ.today Deployment Complete");
console.log("================================");

console.log(`POOLS_CONTRACT=${POOLS}`);
console.log(`POOLS_TOKEN=${TOKEN}`);
console.log(`OPS_ACCOUNT_ID=${ops.accountId}`);
