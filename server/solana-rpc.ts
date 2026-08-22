export interface ParsedTxResult {
  signature: string;
  feePayer: string;
  feeSol: number;
  priorityFeeSol?: number;
  computeUnits: number;
  isMultiBuyBundle?: boolean;
  buyerWallets?: string[];
}

const RPC_ENDPOINTS = [
  process.env?.SOLANA_RPC_URL,
  'https://api.mainnet-beta.solana.com',
  'https://solana-rpc.publicnode.com'
].filter(Boolean) as string[];

/**
 * Fetch and parse a batch of Solana transaction signatures using free Solana JSON-RPC.
 * Batches requests in chunks of 5 with concurrency and rate-limiting safeguards.
 */
export async function fetchTransactionsBatch(
  signatures: string[],
  rpcUrl?: string
): Promise<Record<string, ParsedTxResult>> {
  if (!signatures || signatures.length === 0) return {};

  const uniqueSignatures = Array.from(new Set(signatures.filter(Boolean)));
  const results: Record<string, ParsedTxResult> = {};
  const batchSize = 5;
  const endpoints = rpcUrl ? [rpcUrl] : RPC_ENDPOINTS;

  for (let i = 0; i < uniqueSignatures.length; i += batchSize) {
    const chunk = uniqueSignatures.slice(i, i + batchSize);
    const payload = chunk.map((sig, idx) => ({
      jsonrpc: '2.0',
      id: idx,
      method: 'getTransaction',
      params: [
        sig,
        {
          encoding: 'jsonParsed',
          maxSupportedTransactionVersion: 0
        }
      ]
    }));

    let success = false;
    for (const endpoint of endpoints) {
      if (success) break;
      try {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'User-Agent': 'TrenchZap/1.0'
          },
          body: JSON.stringify(payload)
        });

        if (res.ok) {
          const json: any = await res.json();
          const items = Array.isArray(json) ? json : [json];

          for (const item of items) {
            if (item && item.result && typeof item.id === 'number') {
              const sig = chunk[item.id];
              const txResult = item.result;
              const meta = txResult.meta;
              const message = txResult.transaction?.message;

              // Calculate Base vs Priority Fee
              const sigCount = txResult.transaction?.signatures?.length || 1;
              const baseFeeLamports = sigCount * 5000;
              const totalFeeLamports = meta?.fee ?? baseFeeLamports;
              const priorityFeeLamports = Math.max(0, totalFeeLamports - baseFeeLamports);

              const feeSol = totalFeeLamports / 1e9;
              const priorityFeeSol = priorityFeeLamports / 1e9;
              const computeUnits = meta?.computeUnitsConsumed || 0;

              // Detect Multi-Buy Bundles: check pump.fun swap program instructions
              const instructions = message?.instructions || [];
              let pumpBuysCount = 0;
              const buyerWallets: string[] = [];

              for (const ix of instructions) {
                if (
                  ix.programId === '6EF8rrecthR5Dkzon8Nwu78hRvfCKubJ14M5uBEwF6P' ||
                  ix.program === 'pump'
                ) {
                  pumpBuysCount++;
                }
                // SPL Token Account creation targets
                if (ix.parsed?.type === 'createIdempotent' || ix.parsed?.type === 'create') {
                  if (ix.parsed?.info?.wallet) {
                    buyerWallets.push(ix.parsed.info.wallet);
                  }
                }
              }

              // Extract Fee Payer (Signer 0 or first writable signer)
              const feePayer =
                message?.accountKeys?.find((a: any) => a.signer)?.pubkey ||
                message?.accountKeys?.[0]?.pubkey ||
                message?.accountKeys?.[0] ||
                '';

              const isMultiBuyBundle = pumpBuysCount > 1 || buyerWallets.length > 1;

              results[sig] = {
                signature: sig,
                feePayer,
                feeSol,
                priorityFeeSol,
                computeUnits,
                isMultiBuyBundle,
                buyerWallets: Array.from(new Set(buyerWallets))
              };
            }
          }
          success = true;
        } else if (res.status === 429) {
          // Rate limited, try next endpoint
          continue;
        }
      } catch (err) {
        // Try next endpoint
        continue;
      }
    }

    // Small 100ms throttle between chunks
    if (i + batchSize < uniqueSignatures.length) {
      await new Promise(r => setTimeout(r, 100));
    }
  }

  return results;
}
