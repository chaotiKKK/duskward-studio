# Google Play listing — Duskward Studio 1.0.25

Everything below is ready to paste into Play Console after the app is created.
The signed Android App Bundle is `release/Duskward.Studio-1.0.25-release.aab`
(local build output, not committed).

## App details

- **App name:** Duskward Studio
- **Package name:** com.duskward.studio
- **Category:** Entertainment (alternative: Art & Design)
- **Contact:** https://github.com/chaotiKKK/duskward-studio

## Short description (80 characters max)

```
Prompt a 3D creature, watch it get rigged, then play it in its world.
```

## Full description

```
Duskward Studio turns a short prompt into a fully rigged, animated 3D creature — then drops you into its world.

TYPE IT. WATCH IT FORM.
Describe an animal or a scene, like "a snow leopard with thick winter fur" or "a dragon with dark red wings". Duskward Studio sculpts, rigs, coats and animates it live in front of you, step by step. No downloads, no model files — every mesh, texture and animation is generated in code.

PLAY IT.
Take your creature down a ruined forest trail. Walk, sprint and use its action move while a chase camera follows. Hunt all 8 glowing rune shards against a live timer.

DAILY CHALLENGE.
Every day has one fixed creature and level for everyone. Beat your best time and share a result card with your run.

FEATURES
• Prompt-to-creature forge with a live build replay
• A large bestiary: big cats, canines, rodents, mustelids, birds, reptiles, sea life and more
• Hand-coded dragon, robot dog, mantis, butterfly, android, alien and flying saucer, plus dinosaur and phoenix builds
• Many colours, sizes from tiny to giant, and moods like playful, fierce or sleepy
• Dozens of library relatives (elephant, capybara, kangaroo, beetles and more), each marked when it is an approximation
• Five level moods: sunset, moonlit, dawn, snow and autumn ruins
• Rune shard hunt with personal best times and a daily challenge
• Export a creature as a GLB model with skeleton and baked clips for Blender or 3D tools
• Record a turntable, clip or play video and save it as a file
• Screenshot export and share links that reopen your build
• Touch controls made for phones
• Automatic quality mode keeps play smooth on slower devices
```

## What's new (release notes for 1.0.25)

```
• Creator fits phone screens: the + button stays visible, fields no longer overflow and the action buttons wrap
• Creator uses one column on narrow screens and keeps the action row in view
```

## What's new (release notes for 1.0.24)

```
• New creature creator with a part library: drag parts onto your creature or click them to build
• 88 parts in 14 groups: body shapes, heads, eyes, ears, horns, leg and arm styles, wings, tails, back extras, coats and patterns
• New colour and accent picker, size slider and saved part assemblies
• "Surprise me" makes far more varied creatures, in the creator and in the main studio
• Legs and tails on modular creatures fixed: creatures stand on their feet and the tail sits at the back
```

## What's new (release notes for 1.0.23)

```
• Fix the Android release check so signed App Bundles publish again
```

## What's new (release notes for 1.0.22)

```
• New play mode hazards: red spikes, visible dark pits and three enemy creatures
• Health bar, enemy health and a death loop: when health hits 0 the run ends, then you restart at the trailhead
• Your attack clip damages enemies, scaled by the creature attack stat
• Enemy damage scales with the enemy attack stat; enemies stay on the trail and keep apart
• Sound mute and Effects settings are saved between sessions
• Modular creature stats are balanced: health, speed, jump and attack
```

## What's new (release notes for 1.0.21)

```
• Releases are now built and published by GitHub Actions on every version tag
• Tag version must match package.json before a release can be built
```

## What's new (release notes for 1.0.14)

```
• New random prompt forge: the Surprise button builds fresh creatures from species, colours,
  auras, body features, size and mood, with no repeats
• Prompts can now forge brand-new creatures like griffins, krakens, hydras, yetis and kitsune
• Colour, aura and body words now shape the creature: coat, ears, tail, legs, muzzle and build
• Each prompt picks its own individual, so a new wording forges a new animal
• Forge overlay now shows a real progress bar and Sculpt / Bind / Weave / Finish steps
• Mobile drawer now closes when you tap the dark backdrop
• New creation toast for prompt-invented creatures
```

## What's new (release notes for 1.0.13)

```
• Android GUI fixes
• Inspector and prompt panel now open from a menu button on phones
• System bars and status icons match the dark interface
• Play HUD, levels overlay, prompt dock and touch controls fit small screens
• Prompt inputs use 16 px text on touch devices to stop browser zoom
```

## What's new (release notes for 1.0.12)

```
• Maintenance release with the current code base
• Includes GLB export with skeleton and baked animation clips from 1.0.11
• Includes new android, alien and saucer palettes and the proud/royal mood
• Browser tests now run one file at a time in CI
```

## What's new (release notes for 1.0.11)

```
• GLB export now includes a skeleton and baked animation clips for Blender and other 3D tools
• Library animals export as skinned meshes with all dock clips baked to bone animation
• Custom creatures export as animated node hierarchies plus a named reference skeleton
• Export card and toast now describe the skeleton and clips
• Added a browser test that exports and reloads GLB files for a library animal and a custom dragon
• New palettes for android (Copper, Crimson, Violet, Cobalt), alien (Gold, Azure, Ivory, Rose) and saucer (Azure, Copper, Rose, Pearl)
• New proud/royal mood for king, queen, emperor and crown prompts
```

## What's new (release notes for 1.0.10)

```
• Play actions now use one shared picker for the HUD button, the Space hint and the triggered clip
• Space hint on first entering Play now shows the real action name, not a stale "Action" label
• Play actions run for the exact clip duration for every custom creature, including mood actions
• Added a browser test covering all 7 custom creatures: HUD label, Space hint, full action duration and return to idle
• Web workflow now runs the browser test before the build
```

## What's new (release notes for 1.0.9)

```
• Fixed the flying saucer idle: it now returns to Hover after actions in the studio and in Play mode
• Play mode actions now play for the full clip length instead of being cut off
• HUD action button and Space hint now show the creature's real action name, including Beam, Shriek and Wave
• Space can replay an action during Play mode
• Fixed more prompt compounds: elephant shrew, dung/jewel/click/hercules/scarlet beetle, robo dog, cyber dog, white seal point cat
• Robot dog and mantis plan text now follows the chosen palette
• Web workflow now runs tests before the build
```

## What's new (release notes for 1.0.8)

```
• New hand-coded showpieces: poseable android, big-headed alien and queen, and a flying saucer with tractor beam
• New clips: dragon roar, robot dog bark, mantis clean and threat poses, butterfly rest
• New palettes for dragon, robot dog, mantis, butterfly, android, alien and saucer
• Female variants and names, plus new library relatives such as elephant, capybara, kangaroo and beetles
• Approximations are now labelled in the toast, plan summary and build facts
• Fixed compound prompts (seal point cat, elephant beetle, ant lion, bat-eared fox)
• Fixed camera framing for tall builds and Play mode actions for every custom creature
• Animate dock now scrolls to the active clip and shows a scrollbar
```

## Graphics checklist for Play Console

Upload these before you submit:

- **App icon:** 512 x 512 PNG.
- **Feature graphic:** 1024 x 500 PNG or JPG.
- **Phone screenshots:** at least 2 (up to 8), 16:9 or 9:16, minimum 1080 px on the short edge. Take real screenshots from the app: the studio stage, a level view and play mode with the shard hunt.
- **Tablet screenshots (optional):** 7-inch and 10-inch.

## Play Console forms

- **App access:** no login or account is needed. Choose "All functionality is available without special access".
- **Ads:** the app contains no ads.
- **Data safety:** the app has no accounts and no analytics. It stores best times, daily results and recent prompts only on the device. The only network calls are the in-app update check to GitHub (latest release info) and opening shared links.
- **Privacy policy:** Play Console requires a privacy policy URL for every app. A short page that says the app stores data only on the device and contacts GitHub only for update checks is enough. Host it on GitHub Pages next to the web app.
- **Content rating:** complete the questionnaire. No violence, no user content, no purchases.
- **Target audience:** 13+ or "Everyone". No ads, no in-app purchases.
- **Government apps / financial features / health:** not applicable.

## Upload checklist

1. Create the app in Play Console with package name `com.duskward.studio`.
2. Go to **Test and release → Production → Create new release**.
3. Upload `release/Duskward.Studio-1.0.25-release.aab`.
4. Paste the release notes above under "What's new".
5. Complete the store listing and forms, then submit for review.
6. Google Play handles all future updates for Play installs. Keep the same upload key (`.signing/android-release.jks`) for every new bundle.

## Notes

- The bundle is signed with the existing local upload key (`android/keystore.properties`, not committed). Keep that key file and its password safe; Google Play needs the same upload key for future updates.
- Users who install the APK from GitHub Releases do not get Play updates. In this version they see an update button in the app when a newer GitHub release exists. After the Play listing is live, point them to Play instead.
- Publishing needs a Google Play developer account and Play Console access. None is configured on this machine, so the upload and review steps must be done in Play Console.
