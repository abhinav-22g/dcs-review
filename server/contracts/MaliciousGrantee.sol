// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/// MaliciousGrantee: deterministic and safe for tests.
/// - boundedGasBurn consumes N iterations (bounded) to simulate heavy gas usage
/// - optionally revert on receive to simulate DOS
contract MaliciousGrantee {
    bool public attackMode;
    uint256 public burnIterations;

    constructor(uint256 _burnIterations, bool _attackMode) {
        attackMode = _attackMode;
        burnIterations = _burnIterations;
    }

    // Bounded gas burner (safe): loops a fixed number of times
    fallback() external payable {
        if (attackMode) {
            // Bounded loop that consumes gas but eventually finishes
            for (uint256 i = 0; i < burnIterations; ++i) {
                // trivial op to use gas
                assembly { let x := add(i, 1) }
            }
        }
    }

    // Revert on receive to simulate rejecting ETH
    receive() external payable {
        if (attackMode) revert("I reject ETH payments");
    }
}