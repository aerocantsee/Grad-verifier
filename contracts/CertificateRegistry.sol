// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract CertificateRegistry {
    address public owner;

    struct Certificate {
        bytes32 certificateHash;
        bool valid;
        uint256 issuedAt;
    }

    mapping(bytes32 => Certificate) private certificates;

    event CertificateIssued(bytes32 indexed certificateHash, uint256 issuedAt);
    event CertificateRevoked(bytes32 indexed certificateHash, uint256 revokedAt);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not authorized");
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    function issueCertificate(bytes32 certificateHash) external onlyOwner {
        require(certificateHash != bytes32(0), "Invalid hash");
        require(certificates[certificateHash].issuedAt == 0, "Certificate already registered");
        certificates[certificateHash] = Certificate(certificateHash, true, block.timestamp);
        emit CertificateIssued(certificateHash, block.timestamp);
    }

    function verifyCertificate(bytes32 certificateHash) external view returns (bool valid, uint256 issuedAt) {
        Certificate memory c = certificates[certificateHash];
        return (c.valid, c.issuedAt);
    }

    function revokeCertificate(bytes32 certificateHash) external onlyOwner {
        require(certificates[certificateHash].issuedAt != 0, "Certificate not found");
        certificates[certificateHash].valid = false;
        emit CertificateRevoked(certificateHash, block.timestamp);
    }
}
