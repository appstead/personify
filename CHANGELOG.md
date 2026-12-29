## [0.4.0](https://github.com/appstead/personify/compare/personify-v0.3.0...personify-v0.4.0) (2026-12-29)

### Features

* **panel:** new icon, a key with a face ([acd9288](https://github.com/appstead/personify/commit/acd9288bffe5aaafb50232d7696bba7c0efd0fa5))

### Bug Fixes

* **appearance:** keep settings readable in a narrower window ([dcec901](https://github.com/appstead/personify/commit/dcec90189629acae4ab368b2b1f3636a8d700cd1))
* **syntax:** keep the buttons of the token popover inside it ([bf17eab](https://github.com/appstead/personify/commit/bf17eab3dbfa5f32bb96d49ae13bf136ecb21f62))

## [0.3.0](https://github.com/appstead/personify/compare/personify-v0.2.0...personify-v0.3.0) (2026-12-27)

### Features

* **appearance:** color of a project ([3c3a141](https://github.com/appstead/personify/commit/3c3a1419627120e96dd83093d2d1fd0ca7f44940))
* **appearance:** show which fonts are installed ([1d387e0](https://github.com/appstead/personify/commit/1d387e02de5daf26876df535f2c3ff9df5e29e4b))
* **appearance:** warn about text that is hard to read ([24e28b3](https://github.com/appstead/personify/commit/24e28b35c131ced4df8f2aaa8abec92157aeb935))
* **appearance:** window page and more editor settings ([e1bbe2f](https://github.com/appstead/personify/commit/e1bbe2f815641a5cc7d097ca842c1bab07d0e083))
* **hotkeys:** arguments and several commands on one shortcut ([82c39c8](https://github.com/appstead/personify/commit/82c39c883589ed4dd3e5dcdbabd1351165285bb5))
* **hotkeys:** choose the VS Code profile to edit ([285a9a0](https://github.com/appstead/personify/commit/285a9a0d6b789831197da258d8736cd79063ce88))
* **hotkeys:** say which of the conflicting shortcuts runs ([8f15de6](https://github.com/appstead/personify/commit/8f15de6b3939e6afe514ee4ea1eaad0892e4cc99))
* **panel:** palette that changes a color everywhere ([6dc5d9f](https://github.com/appstead/personify/commit/6dc5d9f8f8b77c4c7167b22ae85733de9e77f349))
* **panel:** search across all pages ([28dce6a](https://github.com/appstead/personify/commit/28dce6a7017446ecfca7786117477dcf0fcdc248))
* **panel:** show where a value is overridden ([da703d9](https://github.com/appstead/personify/commit/da703d9164ad16ff680eaffe9142ad40553a1f37))
* **panel:** undo the last change ([367068a](https://github.com/appstead/personify/commit/367068a17e45eefd64a95e6f2eaee7c6f2778c0a))
* **profiles:** copy colors from one theme to another ([f1bfeeb](https://github.com/appstead/personify/commit/f1bfeeb2f6d25b52fe7699a8dab99f5220d2a06b))
* **profiles:** import shortcuts made on another system ([3edf1d7](https://github.com/appstead/personify/commit/3edf1d78aa4ca992e19b7b60bea4f7869573284e))
* **profiles:** saved setups that also switch the theme ([99c65b6](https://github.com/appstead/personify/commit/99c65b6032a8116737fa8372b2e800dd776f5a30))
* **syntax:** Python, HTML, CSS, JSON, YAML and Markdown ([3f64834](https://github.com/appstead/personify/commit/3f64834713a1baf25bf0c04f8756bc24e8dc46e5))
* **syntax:** take syntax and terminal colors from another theme ([36fb4b3](https://github.com/appstead/personify/commit/36fb4b3fbe97b8140c2a047765424d1dcc478291))

### Bug Fixes

* **appearance:** find the active theme in high contrast mode ([bead918](https://github.com/appstead/personify/commit/bead918edb9e8ad71d1e7546b671aa718d01f638))
* **appearance:** find the active theme when it follows the system ([b18ba1f](https://github.com/appstead/personify/commit/b18ba1f3388f0f4b333b4da4d71ef5961e84af68))
* **hotkeys:** ignore personify.keybindingsPath set by a workspace ([aaeb2fa](https://github.com/appstead/personify/commit/aaeb2fa45dc6fbe7745225b6c176f7900d13af3d))
* **hotkeys:** keep the permissions of keybindings.json ([36b8133](https://github.com/appstead/personify/commit/36b81336fd9993117d419b885f75b32628c73f5a))
* **hotkeys:** never edit another shortcut of the same command ([e392f0c](https://github.com/appstead/personify/commit/e392f0ca80e77e52519ed9a7789fbc76a63a6687))
* **hotkeys:** record the letter the keyboard layout types ([3e4887e](https://github.com/appstead/personify/commit/3e4887e525a558d4b45732075a0f19dcb31a1e95))
* **panel:** allow no images in the content security policy ([fc92f09](https://github.com/appstead/personify/commit/fc92f09d101c146804f81953bfef7b56a64a8224))
* **panel:** drop results that arrive after the panel was closed ([25f6d1d](https://github.com/appstead/personify/commit/25f6d1d2b1bfc520ec31d926640b08f7442b41bd))
* **panel:** undo a step as a whole or not at all ([89e141d](https://github.com/appstead/personify/commit/89e141d8c65846fe20c18891f52b8617f6909c3e))
* **profiles:** bring the theme back after restoring a snapshot ([6fbbec1](https://github.com/appstead/personify/commit/6fbbec15964dc6ee7671eadb6c7e1e11b71db65d))
* **profiles:** drop imported values of the wrong type ([cfadefb](https://github.com/appstead/personify/commit/cfadefbf97a2f4dcf6096d1ab904b9b44bcfe52b))
* **profiles:** include semantic highlighting in reset, setups and export ([42c33ae](https://github.com/appstead/personify/commit/42c33ae5ed1ed944f38e2df308f7c7074af12a7d))
* **profiles:** list what Reset removes before it does ([0de9607](https://github.com/appstead/personify/commit/0de96071168b1eec918b51e682a856e1ee949c72))
* **profiles:** restore a snapshot only where and what it covers ([77b0f32](https://github.com/appstead/personify/commit/77b0f3237ee2189ff54d99aeb1e8a1c95a401841))
* **profiles:** say it plainly when a file is not a profile ([50f588f](https://github.com/appstead/personify/commit/50f588f31b7886c422b7ca9d86025ec3c06dcaec))
* **syntax:** color Go calls without gopls, drop the console token ([584d837](https://github.com/appstead/personify/commit/584d8371bc5d4943996793daff00ac699a946a32))
* **syntax:** read theme files only inside their extension ([75031cf](https://github.com/appstead/personify/commit/75031cfdd2d6af86abc89b27d44a2495a75510a4))

## [0.2.0](https://github.com/yurii-bondar/vs-code-extensions/compare/personify-v0.1.0...personify-v0.2.0) (2026-11-06)

### Features

* **personify:** change a shortcut in its row and see conflicts up front ([b09fdc3](https://github.com/yurii-bondar/vs-code-extensions/commit/b09fdc3ae9353d321fff74f0c85dd53478136ddb))
* **personify:** code samples in the theme's own syntax colors ([081b937](https://github.com/yurii-bondar/vs-code-extensions/commit/081b9372601b42b3bfef22727099fcd5125bf6ea))
* **personify:** live previews and a changes list on the appearance pages ([b94eb68](https://github.com/yurii-bondar/vs-code-extensions/commit/b94eb685e4ee44405590a3e318bd1070fcfb6ddc))
* **personify:** new panel layout with a navigation rail and theme-native colors ([9076874](https://github.com/yurii-bondar/vs-code-extensions/commit/907687420e870ebfe3bf04dd9577c86f5e46a6d9))
* **personify:** snapshots before every big change, and an import you can see first ([97f5580](https://github.com/yurii-bondar/vs-code-extensions/commit/97f5580b8e9ba5ea539d494859ed4db935b45cc0))
* **personify:** style a token where it is clicked, and read custom scopes as chips ([7ea9dd3](https://github.com/yurii-bondar/vs-code-extensions/commit/7ea9dd39b483f5d86a3412fdd9546b9b24f089b4))

### Bug Fixes

* **personify:** a change made just before switching Save to or Apply to stays where it was made ([a574b3a](https://github.com/yurii-bondar/vs-code-extensions/commit/a574b3a0d54199603e7e8a2c4d058bed18bcbfa3))
* **personify:** a shortcut change no longer reloads the whole list twice ([dea9b78](https://github.com/yurii-bondar/vs-code-extensions/commit/dea9b78728201ddcd983bb5e193741cc34645a1f))
* **personify:** accent and warning text readable on every theme ([b4be0f1](https://github.com/yurii-bondar/vs-code-extensions/commit/b4be0f1b7ec394e6bbbcf2e1c2b3e86b04709231))
* **personify:** confirm a saved shortcut only once keybindings.json is written ([4384189](https://github.com/yurii-bondar/vs-code-extensions/commit/43841897ffb1e8d5f9b31dd7be4fb74cf5e8fda6))
* **personify:** keep keybindings.json valid when removing its last entry ([1c8f158](https://github.com/yurii-bondar/vs-code-extensions/commit/1c8f158fcffb5b9646cd4f729f6da5546def4e20))
* **personify:** never overwrite a keybindings.json that could not be read ([c4ecf34](https://github.com/yurii-bondar/vs-code-extensions/commit/c4ecf340f216570587682d6e12f206b222f39a4a))
* **personify:** run on the local machine in remote windows ([6bcaf14](https://github.com/yurii-bondar/vs-code-extensions/commit/6bcaf14eb3a46c6326edb67b2d2e90e40e2b68d8))
* **personify:** say that fonts and sizes apply to every theme under Apply to: current theme ([a764dad](https://github.com/yurii-bondar/vs-code-extensions/commit/a764dad4ce7f1c7199285dc11703fa65f91e9c60))
* **personify:** show a user shortcut as removed when a later -command entry switches it off ([57fd69a](https://github.com/yurii-bondar/vs-code-extensions/commit/57fd69a6ff0e9b79d23d5520272cba7cbfbc122f))
* **personify:** show the new file's shortcuts when keybindingsPath changes ([6711b12](https://github.com/yurii-bondar/vs-code-extensions/commit/6711b12457e90db44c1e3b447473a99c28adbee8))
* **personify:** the semantic highlighting toggle shows what is set at the chosen scope ([060c19c](https://github.com/yurii-bondar/vs-code-extensions/commit/060c19ca2f25cd6a2c066b3da945fc491fe3b32c))
* **personify:** write only the catalog's settings, from a profile and from the panel ([64d7936](https://github.com/yurii-bondar/vs-code-extensions/commit/64d7936aa67520aa9cc1f9ab06df1e514f0a7cea))
