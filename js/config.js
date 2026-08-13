window.APP_CONFIG = Object.freeze({
  contractAddress: "0xD00af78bACCC61758B542340798Cb4B4EFd94B0d",
  sepoliaChainId: 11155111n,

  sepoliaRpcUrls: [
    "https://ethereum-sepolia-rpc.publicnode.com",
    "https://rpc.sepolia.dev",
    "https://public.1rpc.io/sepolia"
  ]
});

window.ABI = Object.freeze({
  owner: ["function owner() view returns (address)"],
  verifyBool: ["function verifyCertificate(bytes32) view returns (bool)"],
  verifyTuple: ["function verifyCertificate(bytes32) view returns (bool valid, uint256 issuedAt)"],
  admin: [
    "function issueCertificate(bytes32 certificateHash)",
    "function revokeCertificate(bytes32 certificateHash)"
  ]
});
