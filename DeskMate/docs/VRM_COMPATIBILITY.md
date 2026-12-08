# VRM compatibility (Phase 2)

**Status: written but not yet run against a real model.** Everything below describes intended behaviour; items marked *unverified* have not been exercised on a real `.vrm` file yet.

## Supported formats
- VRM 1.0 (`VRMC_vrm`) and VRM 0.x (`VRM` extension), to the extent supported by the installed `@pixiv/three-vrm` version. VRM 0.x models are rotated to face the camera on load. *(unverified)*
- Not supported: plain `.glb`/`.gltf`, VRM animation files (`.vrma`, rejected with a specific message), VRM files over 150 MB.

## Import pipeline
1. The file picker runs in the main process; the renderer never supplies a path.
2. Extension, size (1 KB - 150 MB), GLB header, declared length and the embedded JSON are validated. Only the header and JSON chunk are read for inspection; mesh/texture data is never parsed in the main process.
3. Metadata is extracted: title, author, version, license, contact, copyright, humanoid bones, expressions, spring bones, look-at.
4. The file is copied into DeskMate's local library folder (`<userData>/library/models`). It is never uploaded. Removing a character deletes the copy only.
5. The renderer loads the model through `GLTFLoader` + `VRMLoaderPlugin` using `deskmate-vrm://<id>/model`, a protocol that only serves registered library files.
6. A runtime report lists what the model actually supports.

## Runtime behaviour
| Feature | Behaviour |
| --- | --- |
| Scale/position | Measured in rest pose, scaled to a standard height, feet placed on the overlay floor |
| Arms | T-pose arms are lowered procedurally; skipped if arm bones are missing |
| Walk/idle | Procedural leg/arm swing, breathing, head sway using normalised humanoid bones that exist |
| Blinking | VRM expression `blink` when present; skipped otherwise |
| Gaze | VRM look-at toward a slowly moving target when present; cursor tracking arrives in Phase 4 |
| Spring bones | Updated by `vrm.update(delta)` when present |
| Replacing a model | The previous model's geometries, materials and textures are disposed |

## Known limitations
- No animation clips yet (Phase 3); only procedural motion.
- Models are uniformly scaled; spring bone behaviour under scaling is *unverified*.
- Sitting, sleeping, stretching, waving and facial reactions are not implemented yet.
- Very large or heavy models may load slowly; there is a progress indicator but no streaming preview.

## Licensing
Respect each model's license. DeskMate shows the license and creator when the file provides them, but does not enforce terms. DeskMate bundles no third-party character models.
