# Stationary Resort tilt and BREAK/UP — 8 December 2026

## Scope
Owner requested stationary lateral movement from phone tilt and the exact visible label BREAK/UP. Resort stationary tilt now produces a step immediately upon a valid non-zero direction, then repeats every 200 ms while held. Returning to the calibrated centre stops the steps after existing sensor smoothing. The existing lateral-step movement, energy, terrain bounds, collision path and sound are reused. Tuck starts downhill as before. Manual keyboard/touch input takes priority; pauses, stale sensors, airborne/crash state and other activities block the adapter. Free Roam and Slalom stationary behaviour is unchanged. The shared skiing button reads BREAK/UP; vehicle UP is retained.

## Exact patch and verification
- Parent public commit: 6661c4af8c3b2528fc7cec253fd0519ad0ffcc36
- Parent source commit: 4b7013200a392174d5854fc2724f6bd1d44f3e6a
- New game Git blob: a39edd0883976d8996f58da87a04943fb39c36e0
- New game SHA-256: 16947134b35e2cb2478059acf30a99e55320f858a91e20ab01741c9d95831303
- New build input fingerprint: 7ea143929e66d39a7e577795d82305519652e6793d243eeb06cded130aeb277c
- New test Git blob: 76ad1b36d95ec86d72171b47907d2def254a9e18

178 checks passed in the connected JavaScript V8 environment using the fetched production source and existing test harness with a compatible in-memory adapter for Node vm/fs/path/test/assert. No full native Node npm test or rendered browser/physical iPhone test was executed for this patch.

| Test file | Passed |
| --- | ---: |
| tilt.test.cjs | 29 |
| tilt-layout.test.cjs | 4 |
| physics.test.cjs | 17 |
| resort-interface.test.cjs | 20 |
| resort-camera-navigation.test.cjs | 18 |
| startup.test.cjs | 14 |
| portrait.test.cjs | 12 |
| interface.test.cjs | 58 |
| stationary-tilt.test.cjs | 6 |

The original 259-check Node and Chrome evidence belongs to the prior revision. Native Xcode/signing, physical iPhone motion/comfort, touch, sound and sustained performance remain unverified. Run npm test on the source branch for the full Node suite.