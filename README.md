# Mod Editor for OpenDawngate

Make your own mods for [OpenDawngateServer](https://github.com/Aisoga/OpenDawngateServer), the server that makes
the 2014 MOBA Dawngate playable again. You change numbers in a window, read what players will read, and press **Test**
to play your mod on your own PC.

A mod changes the rules of a custom game: the shapers, their abilities, the items, how fast you level up. The normal
game stays as it is. A mod holds only your settings, nothing of the game.

## What you need

- An [OpenDawngateServer release](https://github.com/Aisoga/OpenDawngateServer/releases) **newer than v1.3**, unpacked
  and started once, so that your game is installed. v1.3 and older don't know the editor: until a newer one is out,
  there is nothing to download here.
- The editor's zip, `OpenDawngateModEditor-<version>.zip`, from this project's *Releases* page.

## Installing

1. Unpack the zip **into the folder with `Start-Client.exe`**. It adds one folder, `mod-editor`.
2. Start `Start-Client.exe`. Under your servers, on the left, the launcher now shows **Mod editor**. If the launcher
   was open already, the entry comes by itself after some seconds.

There is no program in the zip: the launcher opens the editor.

**Updating:** close the editor, delete the folder `mod-editor`, and unpack the new zip in its place. Your mods aren't
in it, so they stay.

**Removing it:** delete the folder `mod-editor`. The entry goes, your mods stay.

## Your first mod

1. Click **Mod editor** in the launcher, then **New mod**. Give it a name and choose what to start from: *Empty* is the
   normal game, the others have a few changes in them already. Click **Create**.
2. Click a shaper, then one of its abilities. Each number has a box. Type another number into it: the text on the
   right shows at once what players will read.
3. Click **Save**.
4. Click **Test**, then **Save and start**. The game starts on your PC with your mod, and you are logged in. Choose
   Play, then Practice.
5. Quit the game. The editor comes back, and you can change the next number.

A changed number is coloured. The arrow at its end puts the normal one back, and **Ctrl+Z** undoes the last change.
When a number can't work, the editor says so below it.

The guide [Making a mod](docs/making-mods.md) goes on from here, through every screen.

## The screens

On the left of an open mod:

- **Shapers:** pick one to change its stats, its passive, its basic attack and Q, W, E and R. **All shapers** changes
  everybody's health or speed at once.
- **Items**, **Levelling**, **Experience and vim**, **Match rules** and **Where it's played**: everything else a mod
  can change.
- **Changes:** what your mod changes.
- **Advanced:** the mod's file, only to read.

## Where your mods are

Each mod is a folder in `mods`, beside `Start-Client.exe`. Copy that folder to keep a backup. A mod that you delete in
the editor is moved to `Dawngate-Data\mod-editor\deleted`.

To let others play your mod, click **Upload** at the top. It makes a zip of your mod and sends nothing by itself: give
the zip to somebody who runs a server. They unpack it into the `mods` folder of their server, and everybody who plays
there gets it from the launcher.

## When something goes wrong

The [troubleshooting page](https://github.com/Aisoga/OpenDawngateServer/blob/main/docs/troubleshooting.md#making-mods)
has what the launcher and the editor can say, and what to do.

## Working on the editor

`DEVELOPING.md` in this project's repository says how the page is built and how to run it from a checkout.

## Licence

The GNU Affero General Public License, version 3 only (AGPL-3.0-only); see [LICENSE](LICENSE). The fonts Cinzel and
Alegreya Sans are under the SIL Open Font License; their licences are beside them in `web/fonts`.
