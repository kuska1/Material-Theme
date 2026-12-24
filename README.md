<p align="center">
    <a href="https://github.com/kuska1/Material-Theme/">
        <picture>
          <img src="https://raw.githubusercontent.com/kuska1/Material-Theme/refs/heads/main/.github/logo.svg" alt="Material Logo" width="200">
        </picture>
    </a>
</p>

<div align="center">

# Material
### Theme for Steam ([Millenium](https://steambrew.app)) based on Google's Material 3 Design with some Features.
[Discord](https://discord.gg/aGcKmX5KTs) | [Patreon](https://www.patreon.com/c/flowird) | [Ko-fi](https://ko-fi.com/flowird)

## Screenshots
![Library](https://raw.githubusercontent.com/kuska1/Material-Theme/refs/heads/main/.github/library.jpg)
![Dynamic](https://raw.githubusercontent.com/kuska1/Material-Theme/refs/heads/main/.github/dynamic.gif)

</div>

## Features:
### UI
* Library, overlay, notifications, big picture mode restyles [WIP]
* Download manager restyle
### Style
* Appearance (Light/Dark/OLED)
* Source color (Basic/Custom/Dynamic [Beta])
* Matugen support
* Material icons
* Fonts (Default/Roboto/Open Sans/Google Sans/Fira Sans)
* Alternative online indicator
### Toolbar
* Title collapse
* Icon change
* Title change
* Account button style
* Toolbar buttons hider
* Bottom bar style (Default/Floating)
### Shapes
* Profile picture shape
* Groups picture shape
* Game icons shape
* Achievements icons shape
### Store
* Always visible header
### Library
* What's New style
* Hover animations
### Privacy
* Account Name Hider
* Account Balance Hider
### Extra
* More animations
* Loading style
* Hide scrollbar

## TODO:
### UI
* Store, Community restyles, etc...

## Settings localization

Material reads the Steam interface language through `SteamClient.Settings.GetCurrentLanguage()`.
The settings panel uses bundled translations for 29 Steam languages and falls back
to English for unsupported languages. Restart Steam after changing its language
or updating the theme.

The original names and values in `skin.json` remain the identifiers used by
Millennium to save settings. The localization script translates the displayed
labels, descriptions, tabs, section headings and dropdown choices. It targets
Millennium's desktop sidebar theme editor and depends on its React component
structure, which may change in future Millennium releases.

Translations are machine-generated and welcome corrections. To check the
bundled strings and option mapping, run `node --test tests/localization.test.cjs`.
After editing settings in `skin.json`, run
`python tools/generate-localization.py` to regenerate translations. This optional
development command requires `requests` and sends the theme's UI strings to
Google Translate. The installed theme makes no translation service requests.

To verify in Steam, open Millennium's Material theme settings, change a dropdown
and a toggle, restart Steam, and confirm the selected settings persist. Repeat
with a different Steam interface language.

## Credits:
### Developer
* [kuska1](https://github.com/kuska1)
* [Contributors](https://github.com/kuska1/Material-Theme/graphs/contributors)
### Inspiration & Borrowed the Code
* [NEVKO-UI](https://github.com/dotFelixan/NEVKO-UI)
* [SpaceTheme](https://github.com/SpaceTheme/Steam)

## Contact & Support
* [Discord Server](https://discord.gg/aGcKmX5KTs)
* [Patreon](https://www.patreon.com/c/flowird)
* [Ko-fi](https://ko-fi.com/flowird)
