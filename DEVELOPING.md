# Working on the editor

- [How it is divided](#how-it-is-divided)
- [Running the page from your checkout](#running-the-page-from-your-checkout)
- [The files](#the-files)
- [A new screen](#a-new-screen)
- [The page's API](#the-pages-api)
- [Test](#test)
- [Self-tests](#self-tests)
- [Continuous integration and releases](#continuous-integration-and-releases)

## How it is divided

| Part | Where | What it does |
|---|---|---|
| The page | this repository, `web/` | Everything you see: plain JavaScript modules, no framework, no build step, no outside address |
| The backend | [OpenDawngateServer](https://github.com/Aisoga/OpenDawngateServer), `server/internal/modedit`, inside `Start-Client.exe` | Lists, opens, saves and deletes mods, keeps unsaved work, starts *Test* |
| The compiler | the same project, `server/internal/setup/modc` and `server/internal/modctool` (`Start-Client.exe --modc`) | Knows the mod format and the game: what can be changed, what is wrong with a mod, what its texts say |

The page reaches the backend only over HTTP. The backend runs the compiler as a process of its own. So a rule of the
format is never written in the page: the page shows what the compiler found, in plain words (`web/problems.js`). The
format itself is described in
[mod-packages.md](https://github.com/Aisoga/OpenDawngateServer/blob/main/docs/development/mod-packages.md).

Nothing of the game is in this repository. The portraits, the icons and the ability texts come from the player's own
copy of the game while the editor runs. Please keep it so: no pictures and no texts from the game, not in the self-tests
either.

## Running the page from your checkout

**In the launcher**, with an installed release that was started once:

```
Start-Client.exe --mod-editor --mod-editor-pages <your checkout>\web
```

`editor.json` and `templates` are read from the folder above `web`. A release's own `mod-editor` folder isn't needed.

**Without the launcher**, from a checkout of OpenDawngateServer (Go is needed), in its `server` folder:

```
go run ./tools/modedit --mods <a folder of its own> --copy <a game copy> --pages <your checkout>
```

It prints the page's address with this run's token; open that in a browser. `--copy` is a game copy that the release
has set up, for example `Dawngate-Data\client\Dawngate`; it is only read. This way there is no window and no *Test*, and
`--mods` should not be the folder you play with.

Both read the page's files at each request, so a reload shows your change.

`editor.json` is `{"version": "<major>.<minor>.<patch>", "api": <n>}`. The launcher opens a page only when `api` is
its own number. Raise `api` only together with a backend that speaks it, and `version` with every release.

## The files

| File | What |
|---|---|
| `web/index.html`, `web/editor.css` | The page's frame and all its styles |
| `web/window.js` | The window's buttons, its close, and the calls with this run's token (`window.modWindow`; its head lists them) |
| `web/app.js` | The start: asks for the state every few seconds, reads the catalog once, the keys |
| `web/shell.js` | The bar, the left column, going from screen to screen, open, copy, save, upload, leave |
| `web/api.js` | The calls, their time limits, and what happens when nothing answers |
| `web/store.js` | The open mod: the document, `edit`, undo and redo, unsaved work |
| `web/check.js`, `web/problems.js` | The compiler's answer about the open mod, and its problems in plain words with their *Fix* |
| `web/catalog.js`, `web/format.js`, `web/doc.js` | What the game has; numbers as shown and as stored; comparing and placing in a document |
| `web/model/` | Where a number sits in `mod.json` |
| `web/ui.js` | The pieces the screens are made of: `h`, `Scope`, `field`, `box`, `dialog`, `toast` |
| `web/screens/` | One file for each screen |
| `web/test.js` | The *Test* dialog |
| `web/selftest/`, `test/` | The self-tests with their made-up backend; the runner |
| `web/fonts/` | The two fonts with their licences |
| `templates/` | The starting points of *New mod*: `templates.json` lists them in order, each is `<id>/mod.json` |

## A new screen

Add a file in `web/screens/` and a line in `web/screens/index.js`. The head of `index.js` lists a screen's members:
`id`, `nav` (its entry on the left), `draw`, `changes` (what the mod changes here, in words) and `place` (the field a
problem belongs to). Nothing else in the page names a screen.

- **`draw(scope, route)` runs once for each visit.** What can change later is written by `scope.watch(fn)`, which runs
  after every edit and every answer of the compiler and touches only what differs. `scope.part(node, key, build)`
  builds a part anew when its key changes. So a box that is being typed in is never replaced.
- **Every change goes through `edit(key, fn)`** of `store.js`; `fn(doc, saved)` gets a copy of the document. Edits with
  the same key during one visit of a box are one undo step; the key `""` is always a step of its own.
- **Changed and changed back leaves the file as it was.** Use `stored` of `format.js` for a typed number and `place` of
  `doc.js` for an item of a list, and take an emptied block out.
- **A fix finds its item again by what it says**, never by its place in the list: the document may have changed since.
- `web/screens/shaper.js` with `web/model/abilities.js` is the example to copy.

## The page's API

`http://127.0.0.1:17892`, or another free port when that one is taken. Every `/api/` call carries the token of the
page's address in the header `X-Dawngate-Mod-Editor` (`web/window.js` does it). A POST has a JSON body of at most 4 MB.
The API is defined in the server's repository, `server/internal/modedit`; `ModEditorAPI` in `server/internal/launcher`
and `api` in `editor.json` are its number. It goes up when a call, a member or a code changes so that an older page
would break. New members don't raise it: ignore what you don't know.

| Call | What it does |
|---|---|
| `GET /api/state` | The mods, the starting points, unsaved work of mods that are gone, whether the compiler is ready and whether *Test* can start. Made to be asked every second or so |
| `GET /api/catalog` | Everything a mod can change, with its name, its normal value and its range |
| `GET /api/mod/{id}` | A mod's text, its hash and its unsaved work |
| `POST /api/check/{id}` `{"doc", "scripts"}` | What the document does and what is wrong with it; with `scripts` also the texts of these abilities |
| `POST /api/save/{id}` `{"doc", "base"}` | Saves. `base` is the hash the page opened; a file that was changed since is refused (`changed`) |
| `POST /api/new` `{"title", "from"}`, `POST /api/copy/{id}` `{"title"}` | A new mod, or a copy of one: `{"id"}` |
| `POST /api/delete/{id}`, `POST /api/undelete` `{"deleted"}` | Moves a mod away, and back |
| `POST /api/draft/{id}` `{"doc", "base"}`, `.../drop`, `.../restore` | Keeps unsaved work, throws it away, makes a mod from it |
| `POST /api/test/{id}`, `GET /api/test`, `POST /api/test-stop` | *Test*, below |
| `POST /api/zip/{id}` `{"base"}` | *Upload*: packs the saved mod into `to-send/<id>.zip`: `{"file", "left"}`, `left` being the files it left out. A mod with an error is refused (`errors`, with the `finding`) |
| `POST /api/zip-show/{id}` | Opens Explorer with that zip selected |
| `GET /art/<key>.png`, `GET /art/backdrop.jpg` | The game's pictures, from the player's copy (no token) |

A refusal is `{"ok": false, "code": "...", "error": "..."}`; `error` is a sentence the page shows as it is.

In the catalog, a number as shown is its value times `factor` (left out: 1), then its `unit`.

## Test

*Test* saves the mod, then asks the launcher to play it on this PC. `POST /api/test/{id}` takes
`{"base", "level", "vim"}`: the saved file's hash, the level (1 to 20) and the vim (0 to 20000) to start with. The
status has `step` (`building`, `preparing`, `starting`, `running`, `ending`, `done`), `text`, `note`, `pct` (-1 when it
isn't known), `running` and `error`. The page asks for it until `running` is false.

## Self-tests

```
node test/run.mjs [<name>...]
```

runs the page's self-tests in headless Edge or Chrome, all of them without a name. Node 22 or newer is needed, no
package and no game. `EDGE=<path>` names another browser. The tests are in `web/selftest/`; they
run in the page against the made-up backend of `web/selftest/fake.js`. In a browser, `?selftest=<name>` after the
page's address runs one, and `?selftest=list` names them.

`test/edge.mjs` drives a page with real clicks and keys, for tests of your own.

## Continuous integration and releases

`.github/workflows/ci.yml` checks every push: every script parses, `editor.json` and the starting points are what the
launcher reads, and the self-tests pass. A pushed tag `v<version>` (equal to `editor.json`'s version) also builds
`OpenDawngateModEditor-<version>.zip` and attaches it to the tag's GitHub release. The zip's layout:

```
mod-editor/
  editor.json, README.md, LICENSE
  web/        (all of it)
  templates/  (all of it)
  docs/       (all of it)
```
