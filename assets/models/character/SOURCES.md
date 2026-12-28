# The people: where they come from

`people.bin.gz`, `skin.webp` and `grey-*.webp` are written by `npm run build:character` (tools/build-character.mjs) from the
sources below, fetched by `python3 -I tools/character/fetch.py`. Everything may be used commercially, without attribution
except for the MIT notice of the movement clips.

| Source | What for | Licence |
|---|---|---|
| [MakeHuman](https://github.com/makehumancommunity/makehuman), commit `a8bc2d54ff0ac92e78ff71431b1023eda42bf482`: base mesh, targets, default rig weights | body, faces, ages | CC0 1.0 (`LICENSE.ASSETS.md` there; only the data is used, none of the program's AGPL code) |
| MakeHuman system assets, `makehuman_system_assets_cc0.zip` | eyes, teeth, lashes, brows, skin, 10 hair meshes, everyday clothes, shoes | CC0 1.0 (each asset's own entry in the pack) |
| MakeHuman pack `faceunits01.zip` | expressions, mouth shapes of speech | CC0 1.0 (each target's own entry in the pack) |
| Own work (tools/character/garments.mjs, js/character/headwear.js, gear.js, moves.js) | winter and sports clothes, hood, caps, helmets, bun, gear, movements | own |
| [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox): `../person-clips.bin`, movement only, no figure | standing, talking, listening | MIT, `../LICENSE-rocketbox.txt` |

Nothing under CC-BY, no scans of real people, no brand names or logos.

## Checksums (SHA-256)

| File | |
|---|---|
| `3dobjs/base.obj` | `8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c` |
| `faceunits01.zip` | `d113107bd7eb59f3af4df6fc0ec29bfcc593f496d0b336aec14f086a80ce7146` |
| `targets/` | `ee9d102ec8b76b9252a8918f60b485aa8015fa60635aa6c9e30a8e0072836535` |
| `hair/` | `5e4ba91334bc7f2cf16b3bec29341d01e87b408c7cf93e4ab2711d41cb6ce4e1` |
| `clothes/` | `ecf2db12f923346b9155babbc1868d160c4c57ee15258a1978e33793e255372f` |
| `eyes/` | `5f7e359abcf5947c4373e2fccf3514152326b0108486100e0b9fc8221366c977` |
| `eyebrows/` | `1ac5cfc4cc3b7b665627b1840a89e480c5b0b620ff112c5ec44ec3287f3e543b` |
| `eyelashes/` | `cae37e9abd6fee3e78e077922b26e69834483d5606e34ad996b18cfcf6efca53` |
| `teeth/` | `8a395de39f7ffde03e248e70242932856ddecc2f0b7f5f6aa009805de3a5838a` |
| `skins/` | `9d58188954c360e42045a6fd49a76fd508f9d896349258f6d18667aa81e89e3f` |

Folders: the checksum of the sorted list of their files' checksums (`find <folder> -type f | LC_ALL=C sort`, each through
`shasum -a 256`, the list through it again), as they lay in the cache when the files were built.
