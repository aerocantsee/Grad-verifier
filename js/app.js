function credentialApp() {
  return {
    page: "home",
    contractAddress: window.APP_CONFIG.contractAddress,
    networkLabel: "Sepolia testnet",
    chainId: null,
    account: "",
    ownerAddress: "",
    walletConnected: false,
    ownerStatus: "Not checked",
    ownerStatusClass: "",
    ownerReadError: "",
    registrarError: "",
    registrarInfo: "",
    registrarBusy: false,
    registrarStage: "",
    verifierFile: null,
    registerFile: null,
    revokeFile: null,
    verifierHash: "",
    verificationResult: "",
    verifierLoading: false,
    verifierInfo: "",
    verifierError: "",

    async init() {
      if (window.ethereum) {
        window.ethereum.on("accountsChanged", () => {
          if (this.page === "registrar") this.refreshRegistrar();
        });
        window.ethereum.on("chainChanged", () => {
          if (this.page === "registrar") this.refreshRegistrar();
        });
      }
    },

    setFile(event, target) {
      const file = event.target.files?.[0];
      if (!file) return;
      if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
        if (target === "verifier") this.verifierError = "Please select a PDF file.";
        else this.registrarError = "Please select a PDF file.";
        return;
      }
      if (target === "verifier") { this.verifierFile = file; this.verificationResult = ""; this.verifierError = ""; }
      if (target === "register") { this.registerFile = file; this.registrarError = ""; }
      if (target === "revoke") { this.revokeFile = file; this.registrarError = ""; }
    },

    formatBytes(n) {
      if (n < 1024) return `${n} B`;
      if (n < 1048576) return `${(n/1024).toFixed(1)} KB`;
      return `${(n/1048576).toFixed(1)} MB`;
    },

    async hashFile(file) {
      const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
      return "0x" + [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2,"0")).join("");
    },

    async verifyCertificate() {
      this.verifierLoading = true; this.verifierError = ""; this.verifierInfo = ""; this.verificationResult = "";
      try {
        this.verifierInfo = "Calculating SHA-256 fingerprint…";
        this.verifierHash = await this.hashFile(this.verifierFile);
        this.verifierInfo = "Checking Sepolia…";
        const result = await Blockchain.verifyHash(this.verifierHash);
        this.verificationResult = result.valid ? "valid" : "invalid";
        this.verifierInfo = result.valid ? "Certificate is registered and currently valid." : "No valid registration was found for this exact PDF.";
      } catch (e) {
        this.verifierError = this.friendlyError(e);
      } finally { this.verifierLoading = false; }
    },

    async connectRegistrar() {
      this.registrarError = ""; this.ownerReadError = ""; this.registrarInfo = "";
      try {
        const r = await Blockchain.connectRegistrar();
        this.account = r.account;
        this.chainId = r.chainId;
        this.ownerAddress = r.owner || "";
        this.walletConnected = true;
        this.ownerReadError = r.ownerError || "";

        const expected = BigInt(window.APP_CONFIG.sepoliaChainId);
        if (BigInt(r.chainId) !== expected) {
          this.ownerStatus = "Wrong network — switch MetaMask to Sepolia";
          this.ownerStatusClass = "unauthorized";
          return;
        }

        if (r.ownerError) {
          this.ownerStatus = "Owner could not be read";
          this.ownerStatusClass = "unauthorized";
          return;
        }
        this.updateOwnerStatus();
      } catch (e) {
        this.walletConnected = false;
        this.ownerStatus = "Unable to verify authorization";
        this.ownerStatusClass = "unauthorized";
        this.registrarError = this.friendlyError(e);
      }
    },

    async refreshRegistrar() {
      if (!window.ethereum) return;
      try {
        const r = await Blockchain.connectRegistrar();
        this.account = r.account; this.chainId = r.chainId; this.ownerAddress = r.owner || ""; this.walletConnected = true;
        this.ownerReadError = r.ownerError || "";
        if (!r.ownerError) this.updateOwnerStatus();
      } catch (e) {
        this.registrarError = this.friendlyError(e);
      }
    },

    updateOwnerStatus() {
      if (!this.account || !this.ownerAddress) {
        this.ownerStatus = "Not checked"; this.ownerStatusClass = ""; return;
      }
      const same = this.account.trim().toLowerCase() === this.ownerAddress.trim().toLowerCase();
      this.ownerStatus = same ? "✓ Authorized — wallet matches contract owner" : "✕ Not authorized — wallet does not match owner";
      this.ownerStatusClass = same ? "authorized" : "unauthorized";
    },

    async registerCertificate() {
      await this.sendAdminTx("register");
    },

    async revokeCertificate() {
      await this.sendAdminTx("revoke");
    },

    async sendAdminTx(action) {
      this.registrarBusy = true; this.registrarError = ""; this.registrarInfo = "";
      try {
        if (!this.walletConnected) await this.connectRegistrar();
        if (!this.walletConnected) throw new Error("Connect the registrar wallet first.");
        if (BigInt(this.chainId) !== BigInt(window.APP_CONFIG.sepoliaChainId)) throw new Error("MetaMask is not on Sepolia.");
        if (!this.ownerAddress) throw new Error("The contract owner could not be read. See the diagnostic panel.");
        if (this.account.toLowerCase() !== this.ownerAddress.toLowerCase()) throw new Error("The blockchain owner check says this wallet is not authorized. Compare the exact addresses shown above.");

        const file = action === "register" ? this.registerFile : this.revokeFile;
        if (!file) throw new Error("Select a PDF first.");

        this.registrarStage = "Hashing PDF…";
        const hash = await this.hashFile(file);

        const r = await Blockchain.connectRegistrar();
        const method = action === "register" ? "issueCertificate" : "revokeCertificate";
        this.registrarStage = "Waiting for MetaMask…";
        const tx = await r.contract[method](hash);
        this.registrarStage = "Transaction pending…";
        const receipt = await tx.wait();

        if (!receipt || receipt.status !== 1) throw new Error("The transaction did not confirm successfully.");
        this.registrarStage = "Confirmed";
        this.registrarInfo = action === "register"
          ? "✓ Certificate registered successfully on Sepolia."
          : "✓ Certificate revoked successfully on Sepolia.";
      } catch (e) {
        this.registrarError = this.friendlyError(e);
      } finally {
        setTimeout(() => { this.registrarBusy = false; this.registrarStage = ""; }, 400);
      }
    },

    clearVerifier() { this.verifierFile = null; this.verifierHash = ""; this.verificationResult = ""; this.verifierError = ""; this.verifierInfo = ""; },
    clearRegister() { this.registerFile = null; },
    clearRevoke() { this.revokeFile = null; },

    friendlyError(e) {
      console.error(e);
      if (!e) return "Unknown error.";
      if (e.code === 4001 || e.code === "ACTION_REJECTED") return "MetaMask request was rejected.";
      if (e.code === "CALL_EXCEPTION") return "The contract call reverted. Check the contract address and ABI.";
      if (e.code === "INSUFFICIENT_FUNDS") return "The registrar wallet does not have enough Sepolia ETH for gas.";
      if (e.code === "NETWORK_ERROR") return "The wallet or RPC provider could not reach the network.";
      if (/failed to fetch|load failed|networkerror/i.test(e.message || String(e))) return "The browser could not reach the Sepolia RPC. The app now tries multiple public Sepolia RPCs; check your internet connection and the browser Console if this persists.";
      if (e.reason) return e.reason;
      if (e.shortMessage) return e.shortMessage;
      return e.message || String(e);
    }
  };
}
