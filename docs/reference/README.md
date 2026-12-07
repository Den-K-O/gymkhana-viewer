# Reference material

Third-party regulations, course maps and figure schemes used while building the app.
They are not ours to redistribute, so they are **not in the repository**: fetch them from
the sources below into the folders named here (the folders are git-ignored). Only this
README and our own transcription, `figures-catalogue.md`, are part of the project.

## regulations/
| File | What it gives us | Source |
|------|------------------|--------|
| `mcf-uk-motogymkhana-regulations-2014.pdf` | **Adachi cone colour system** (§6.1); start/goal box min 1.5 m wide, 3–5 m long, 25 cm start line (§6.2); penalties (§7.4) | http://www.motogymkhana.org/wp-content/uploads/2014/01/Moto-Gymkhana-Regulations-2014.pdf |
| `international-gymkhana-gp-regulation.pdf` | **4-cone start/finish gate** with painted lines; timing sensor on the start line, 300–550 mm high; **course < 20 m wide, < 40 m long**; penalties | https://docs.google.com/document/d/1z1DHoVs4zsAwmSEQxxRgGpL0vKaeqICz4s8OLOm3IOY |
| `base-figures-competition-regulation.pdf` | Figure ladder 8 GP → Pita GP → Shiso GP → Umigame GP → Rotations GP; cone heights 300 / 450 mm; same gate rules | https://docs.google.com/document/d/1Z9Wapr3NuLRJ9YuOCqdOqnUQiHjDyz8fZugH6G8s1cI |

Both Google Docs regulations are published by the gymkhana-cup project.

## course-maps/
| File | What it gives us | Source |
|------|------------------|--------|
| `gp8-layout-dimensions.jpg` | GP8: gate 2 × 3 m; cone A 3 m beyond the gate front; cone B 12 m beyond A | https://sites.google.com/view/8gp-world/how-to-set-up-the-course |
| `umigame-layout-dimensions.jpg` | Umigame: gate 1.5 × 3 m; A 4 m beyond the gate; B and C 6 m beyond A at ±3.5 m; D 6 m beyond B and C | https://sites.google.com/view/umigame-gp/about/all-course-map |
| `umigame-gp-3panel-route.jpg`, `umigame-gp2-3panel-route.jpg`, `umigame-gp3-3panel-route.jpg` | **The print format we copy.** Each course is 3 consecutive panels, every panel shows the full layout, colours change within a panel, crossings are drawn knot-style, multi-laps as spirals, panels start with a Y tail and end with an arrow | same page |
| `timing-sensor-placement-ok-ng.png` | Sensor on or beside the front gate cones is OK; in front of them is NG (+1 s) | Umigame / GP8 regulation pages |
| `cone-and-sensor-heights.png` | Official cone 45 cm; sensor 10–100 cm (Japanese series) | https://sites.google.com/view/8gp-world/how-to-set-up-the-course |

## figures-ua/ — Motogymkhana Ukraine base figures
16 scheme images (GP-8, Rotation, L, Umigame ×3, Shiso, Triangle, Satokana, Kota,
Ikkyukana, High-Speed Switch & Link, Arrow, Double, TUNA, KAY), fetched through the
site's API on 2026-12-05.
- `descriptions-uk.md` has each figure's description (Ukrainian, verbatim) and its
  best approved time.
- Source: https://www.motogymkhana-ukraine.org.ua/motogymkhana-base-figure-competitions/

`regulations/ua-basic-figures-rules.md` holds the Ukrainian base-figure rules
(UK/EN text): cone height ≥ 45 cm (30 cm minimum), timer format, penalties.
Source: https://www.motogymkhana-ukraine.org.ua/rules-basic/

## figures-catalogue.md
**All 16 layouts transcribed into SPEC coordinates**, with gate type and size, cone
positions, panel count, best time and drawing conventions. This is the fixture
source for SPEC §9.

## Not collected
- Pita GP layout: not found on non-Russian sources.
- Wikipedia: Gymkhana (motorcycle). General background only. https://en.wikipedia.org/wiki/Gymkhana_(motorcycle)
