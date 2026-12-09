# Asset credits

Third-party visual assets used by this site. Licences were checked on each asset's own page on 2026-12-08.
Originals are kept (git-ignored) in `assets-src/`; optimised outputs are in `public/assets/`.

All photos: resized, metadata stripped, converted to WebP (`cwebp -m 6 -sharp_yuv`); the site additionally
shows them tinted/duotoned toward cobalt. For CC BY-SA images, the modified image itself stays under the same
BY-SA licence (this does not extend to the rest of the site).

| Asset | Creator | Source URL | Licence | Attribution required | Local path | Changes made |
|---|---|---|---|---|---|---|
| Rotary desk telephone 3D model ("Phone") | Poly by Google | https://poly.pizza/m/esa-gfuZgup | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | Yes | `public/assets/models/hero-phone.glb` (orig. `assets-src/model/rotary-phone_poly-by-google_orig.glb`) | `gltf-transform optimize`: welded/simplified 2,370 -> 2,046 triangles, texture PNG -> WebP (256px), meshopt compression + quantization; 40.7 KB -> 13.5 KB |
| Call centre, rows of cubicles ("Telecontact orel.jpg") | Rediys | https://commons.wikimedia.org/wiki/File:Telecontact_orel.jpg | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Yes (+ share-alike) | `public/assets/img/callcentre.webp`, `public/assets/img/callcentre.avif` | Resized to 2000x1334, WebP q74 / AVIF q58 |
| Empty call centre in Lakeland, FL ("Callcentre.jpg") | Petiatil (English Wikipedia) | https://commons.wikimedia.org/wiki/File:Callcentre.jpg | Public domain (released by author) | No (credit is courteous) | `public/assets/img/callcentre-alt.webp` | Resized to 2000x1497, WebP q78 |
| Cream push-button desk phone on dark desk ("white and black ip desk phone") | Giorgio Trovato (@giorgiotrovato) | https://unsplash.com/photos/_geAgtjqLzY | [Unsplash License](https://unsplash.com/license) | No (credit appreciated) | `public/assets/img/phone-desk.webp` | Resized to 1600x1067, WebP q78 |
| Hand dialling a black rotary telephone ("A hand presses the dial of a vintage rotary telephone on a desk next to a sleek laptop.jpg") | Shixart1985 | https://commons.wikimedia.org/wiki/File:A_hand_presses_the_dial_of_a_vintage_rotary_telephone_on_a_desk_next_to_a_sleek_laptop.jpg | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) | Yes | `public/assets/img/phone-desk-alt.webp` | Resized to 1600x1068, WebP q78 |
| Blue-and-white azulejo wall, Porto ("Porto - Azulejos - 54946692875.jpg") | _morgado2 (Flickr: https://www.flickr.com/photos/203235485@N07/54946692875/) | https://commons.wikimedia.org/wiki/File:Porto_-_Azulejos_-_54946692875.jpg | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) | Yes | `public/assets/img/azulejo.webp` | Resized to 1600 wide, centre-cropped to 16:9 (1600x900), WebP q50 |
| Blue-and-white azulejo facade tiles, Porto ("Porto Tiles 09.JPG") | TeWeBs | https://commons.wikimedia.org/wiki/File:Porto_Tiles_09.JPG | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Yes (+ share-alike) | `public/assets/img/azulejo-alt.webp` | Resized to 1600 wide, centre-cropped to 16:9 (1600x900), WebP q46 |
| Rua Augusta Arch / Praça do Comércio, Lisbon, black and white ("Rua Augusta Arch.jpg") | Mark Fischer (Flickr: https://www.flickr.com/photos/fischerfotos/51950911762/) | https://commons.wikimedia.org/wiki/File:Rua_Augusta_Arch.jpg | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) | Yes (+ share-alike) | `public/assets/img/lisbon-bank.webp` | Resized to 1800x1013, WebP q70 |
| Former Banco Totta & Açores building, Rua do Ouro, Lisbon ("Banco Totta, Lisboa, Dec 2014.jpg") | Tuga1143 | https://commons.wikimedia.org/wiki/File:Banco_Totta,_Lisboa,_Dec_2014.jpg | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) | Yes (+ share-alike) | `public/assets/img/lisbon-bank-alt.webp` | Resized to 1800 wide, cropped to 16:9 from the bottom (1800x1012, top quarter removed), WebP q74 |
| Calculator, hand with pen over printed columns of figures ("Analyzing Financial Data (5099605109).jpg") | Dave Dugdale | https://commons.wikimedia.org/wiki/File:Analyzing_Financial_Data_(5099605109).jpg | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) | Yes (+ share-alike) | `public/assets/img/ledger.webp` | Resized to 1600x1066, WebP q78 |
| Euro banknotes and coins ("Euro coins and banknotes.jpg") | Avij | https://commons.wikimedia.org/wiki/File:Euro_coins_and_banknotes.jpg | Public domain (released by author) | No (credit is courteous) | `public/assets/img/ledger-alt.webp` | Resized to 1600 wide, centre-cropped to 16:9 (1600x900), WebP q62 |
| Office furniture models: desk, desk chair, computer screen, keyboard, mouse, ceiling lamp, wall, window wall ("Furniture Kit" 2.0) | Kenney (kenney.nl) | https://kenney.nl/assets/furniture-kit | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) | No (credit is courteous) | `public/assets/models/office/*.glb` (orig. `assets-src/kenney/furniture-kit.zip`) | Eight of 140 GLBs copied unmodified (90 KB total); recoloured to the site palette and merged per model at load time for instancing |
Suggested credit line format: `"<Title>" by <Creator>, <Licence> (link), via Wikimedia Commons / Poly Pizza / Unsplash; cropped and recoloured.`

Notes

- `hero-phone.glb` requires `EXT_meshopt_compression`, `KHR_mesh_quantization` and `EXT_texture_webp`; the loader needs a MeshoptDecoder.
- `ledger-alt.webp` shows euro banknotes. The image is public domain, but the ECB has its own reproduction rules for banknote images (overlapping, partial, low-resolution depictions such as this are the usual safe form). Prefer `ledger.webp` if in doubt.
- `lisbon-bank-alt.webp` includes three small flags on the facade (one is a red corporate flag, emblem not legible at this size) and one pedestrian seen from behind.
- `callcentre.webp` shows operators from behind; one small face with glasses is visible at mid-right, and one monitor shows a small company wallpaper. Neither is legible after tinting at normal sizes.

## Considered and rejected

- "Call center (8301477546).jpg", Carlos Ebert, CC BY 2.0 (Wikimedia Commons): moody black-and-white cubicles, but repeated "ibi" brand signs hang throughout the frame and several faces are identifiable.
- "Callcenter Labyrinth (24313626235).jpg", Rolf Dietrich Brecher, CC BY-SA 2.0: phone-camera softness, half the frame is ceiling; weaker than the two kept.
- "DefPuebloCABA - Centro de contacto.jpg", CC BY-SA 4.0: two operators in recognisable profile, legible whiteboard notes.
- "Integrated Call Center.jpg", "Dantewada Yuva BPO.jpg", "Femme dans un centre d'appel.jpg" and US military call-centre photos (Commons): prominent identifiable faces / uniforms, off-brief.
- Unsplash "people working at desks in open office" (Arlington Research): bright modern open-plan office, reads as corporate stock, faces visible.
- "FeTAp-611-neu.jpg", Achimsh, CC BY 3.0: good rotary phone, but photographed on a carpet beside a "Deutsche Bundespost" leaflet with "Feuer / Notruf" on the dial.
- Unsplash desk phones by Julian Hochgesang, Nishal Pavithran, Muhammed ÖÇAL: modern IP handsets with likely brand marks, cluttered desks, or a film poster in frame.
- Commons "Kameari Park Front Police Box telephone and clipboards": Japanese stickers and handwriting, wrong context.
- "Edifício do Banco Lisboa & Açores (Rua do Ouro, 77) 79.jpg", Kent Wang, CC BY 4.0: excellent facade, but the carved "BANCO TOTTA & AÇORES" name and a bank flag are prominent (brand signage).
- Rua Augusta arch colour photos (various): crowds, tour buses and tuk-tuks; the black-and-white frame is calmer.
- "P059776-902916.jpg", European Commission, CC BY 4.0: hands with coins, receipt and a 10-euro note, but it is a 2023 Croatian cafe receipt with a QR code; wrong era and place.
- Historic savings-bank passbooks and ledger scans (Commons): flat document scans in Polish/Russian, no pen, off-subject.
- Narrative azulejo panels (Vimeiro, Porto de Ave, São Bento): figurative scenes rather than a repeating pattern, unsuitable as a texture band.
- Polychrome (yellow/green) azulejo facades in Lisbon: off-palette, and shot at an angle with windows and balconies.
- 3D: Poly Haven has no desk telephone (only a payphone, a field radio and a telephone-shaped wall clock). Poly Pizza alternatives considered: "Low poly phone" by Anastasiia Ku (CC BY 3.0, pink rotary, 900 triangles, coarser silhouette), "Office Phone" by dook (CC BY 3.0, IP desk phone, 5,216 triangles, reads less clearly at small size), "Phone" by Poly by Google (red push-button with long cord, awkward bounding box).
- Sources that could not be searched directly: unsplash.com and pexels.com return 403 to command-line clients (bot challenge). Not bypassed; Unsplash was reached through the standard web-fetch tool, Pexels was skipped.

## Removed from the shipped site in the redesign (kept in `assets-src/`)

`callcentre.avif`, `lisbon-bank-alt.webp`, `azulejo.webp`, `azulejo-alt.webp`, `ledger-alt.webp`, `phone-desk-alt.webp` are no longer used
by any page and were deleted from `public/assets/img/`. The presentation now shows the team's original PowerPoint slides; photographs on
those slides are the team's own selections and are not covered by this file.
