# Brand images

The mark is a key that got a face: a keycap for the shortcuts, a curly brace on its side for a mustache, a painter's beret for the colors.

| File | Made with |
|---|---|
| `media/icon.svg` | drawn by hand; the tab of the panel and its logo |
| `media/icon.png` | `keycaps.py`, scene `icon`, centered and scaled to 256 px |
| `docs/images/hero.jpg`, `docs/images/social-preview.png` | `keycaps.py`, scene `row`, then `compose.py` for the text |
| the other `docs/images/*.png` | screenshots of VS Code with the extension installed, 1500 × 970 at 2x, scaled to 2000 px |

Colors: violet `#6A55F0`, cream `#F4EBDD`, ink `#221C46`, red `#F2432F`, amber `#F0A92E`. The font is Nunito (Black and Bold), under the Open Font License.

`compose.py` needs Pillow. The renders need Blender 5:

```
blender -b --python keycaps.py -- icon "$PWD/icon.png" 1024 256
blender -b --python keycaps.py -- row "$PWD/social.png" 2560 160 Nunito-Black.ttf '#F0A92E' 2 -14
blender -b --python keycaps.py -- row "$PWD/hero.png" 2400 160 Nunito-Black.ttf '#F0A92E' 3 -7
python compose.py social.png social-preview.png 1280x640 "Make VS Code yours" "Hotkeys, colors, fonts and syntax in one panel" Nunito-Black.ttf Nunito-Bold.ttf 416,76,36
python compose.py hero.png hero-text.png 1800x600 "Make VS Code yours" "Hotkeys, colors, fonts and syntax in one panel" Nunito-Black.ttf Nunito-Bold.ttf 444,76,36
```
