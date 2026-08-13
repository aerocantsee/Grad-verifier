window.Blockchain = (() => {
  const cfg = window.APP_CONFIG;

  function ensureEthers() {
    if (!window.ethers) throw new Error("ethers.js did not load. Check your internet connection.");
  }

  async function getWorkingReadProvider() {
    ensureEthers();
    let lastError;
    for (const url of cfg.sepoliaRpcUrls) {
      try {
        const provider = new ethers.JsonRpcProvider(url, {
          name: "sepolia",
          chainId: Number(cfg.sepoliaChainId)
        });
        const network = await provider.getNetwork();
        if (network.chainId !== cfg.sepoliaChainId) {
          throw new Error(`RPC returned chain ID ${network.chainId}, expected ${cfg.sepoliaChainId}.`);
        }
        await provider.getBlockNumber();
        return provider;
      } catch (e) {
        lastError = e;
      }
    }
    throw new Error(
      "All configured Sepolia read RPC endpoints failed. " +
      "This is a network/RPC problem, not a wallet-owner problem. " +
      "Open the browser Console for the individual RPC errors. Last error: " +
      (lastError?.message || lastError)
    );
  }

  async function getOwner(provider) {
    const c = new ethers.Contract(cfg.contractAddress, window.ABI.owner, provider);
    return await c.owner();
  }

  async function verifyHash(hash) {
    const provider = await getWorkingReadProvider();

    try {
      const c = new ethers.Contract(cfg.contractAddress, window.ABI.verifyTuple, provider);
      const result = await c.verifyCertificate(hash);
      return { valid: Boolean(result[0]), issuedAt: result[1] ?? 0n, rpc: provider };
    } catch (tupleError) {
      try {
        const c = new ethers.Contract(cfg.contractAddress, window.ABI.verifyBool, provider);
        return { valid: Boolean(await c.verifyCertificate(hash)), issuedAt: 0n, rpc: provider };
      } catch (boolError) {
        throw new Error(
          "The Sepolia RPC is reachable, but verifyCertificate() could not be called. " +
          "Check that the deployed contract at " + cfg.contractAddress +
          " has the expected verification function. Details: " +
          (boolError?.shortMessage || boolError?.message || boolError)
        );
      }
    }
  }

  async function connectRegistrar() {
    ensureEthers();
    if (!window.ethereum) throw new Error("MetaMask was not detected.");

    const provider = new ethers.BrowserProvider(window.ethereum);
    await provider.send("eth_requestAccounts", []);
    const signer = await provider.getSigner();
    const account = await signer.getAddress();
    const network = await provider.getNetwork();

    if (network.chainId !== cfg.sepoliaChainId) {
      return {
        provider, signer, account, chainId: network.chainId,
        owner: null, contract: new ethers.Contract(cfg.contractAddress, window.ABI.admin, signer),
        ownerError: `MetaMask is connected to chain ${network.chainId}. Switch to Sepolia (11155111).`
      };
    }

    let owner = null, ownerError = "";
    try {
      const ownerContract = new ethers.Contract(cfg.contractAddress, window.ABI.owner, provider);
      owner = await ownerContract.owner();
    } catch (e) {
      ownerError = e?.shortMessage || e?.message || String(e);
    }

    return {
      provider, signer, account, chainId: network.chainId, owner, ownerError,
      contract: new ethers.Contract(cfg.contractAddress, window.ABI.admin, signer)
    };
  }

  return { getWorkingReadProvider, getOwner, verifyHash, connectRegistrar };
})();
