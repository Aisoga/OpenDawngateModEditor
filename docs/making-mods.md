# Making a mod

This guide takes you from nothing to a mod you have played, then through every screen, then to handing it on. You
need the editor; the [README](../README.md) says how to install it.

A mod changes the rules of a custom game. The normal game stays as it is, on your PC and on every server.

## Your first mod in five minutes

1. Start `Start-Client.exe` and click **Mod editor**.
2. Click **New mod**.
3. Type the name Quick Duels, leave **Empty** chosen and click **Create**.
4. Click **Viyana**. Her Q opens.
5. At **Damage**, type 90 into the first box. The text on the right says 90 now, too: that is what players will read.
6. Click **Save**.
7. Click **Test**, then **Save and start**. The game starts with your mod, and you are logged in.
8. In the game choose Play, then Practice, and take Viyana. Rest the mouse on her Q: its text says 90.
9. Click **Stop the test** in the editor, or quit the game.

That was a whole mod. The rest is more of the same: find a number, type another one, read the text, save.

Good to know:

- A changed number is coloured, and the normal one stands below it. The arrow at the end of the line brings it back.
- **−10%** and **+10%** change all ranks of a line at once.
- **Ctrl+Z** takes back your last change, **Ctrl+Y** makes it again, and **Ctrl+S** saves.
- You can close the editor at any time. When something wasn't saved, it asks you next time whether to go on with it.

## Shapers

Click a shaper, then **Stats**, **Passive**, **Basic** (the basic attack) or **Q**, **W**, **E** and **R**. The numbers
that matter most are at the top. The rest is under **More numbers**, which you open with a click.

**Extra from stats** is what an ability gains from the shaper's own stats. **From Power** 60 on 90 damage means: with
100 Power the ability deals 150, before the target's Magic Resistance.

Some numbers only count something, such as shots or stacks. Those can't be changed, and the editor says so beside them.

Try it with your mod:

1. Click **Shapers**, then **Viyana**.
2. At **From Power**, type 70.
3. Click **More numbers**.
4. At **Speed of the bolt and of the healing bolts**, type 1800.

**All shapers**, above the portraits, changes everybody's health or speed at once. What you change on a single shaper
comes on top of it.

## Items

Pick an item to change its price and its stats. Rest the mouse on a picture to read its name.

Below the numbers you see what the item is **Built from** and what it is **Used for**. An item can't cost more than
what is built from it. When it would, the editor says so and offers a price that fits.

Try it:

1. Click **Items**, then **Will**.
2. At **Price**, type 300.

## Levelling

Here you set how many ranks the abilities have, when they open, and which levels give a point to spend. **Level by
level** shows all 20 levels in one picture. Click a level's number of points to change it. The line below says whether
the points are enough for all ranks.

Try it:

1. Click **Levelling**.
2. Under **The ultimate**, click **+** until it has 5 ranks.
3. Click **It ranks up by itself**. Now it costs no points, and the points of the other levels are spread anew.

When an ability has more ranks than in the normal game, the editor fills in the new ones. Look at them on the shaper's
screen: they are dashed until you type over them.

## Experience and vim

How much experience fights, minions and creatures give, how fast a fallen player is back, and how vim comes in. Most of
it reads as a sentence with a number in it. What the normal game doesn't have at all has a box to tick, for example
**Permanent stats can be bought**. Its numbers appear when you tick it.

## Match rules

How a match is won and what the map gives. **Start from a card** sets several rules at once, such as **Brawl** or
**Kill Race**. A card replaces the rules you had set.

The dashed numbers are the ones your mod doesn't touch. There every map keeps its own.

Try it:

1. Click **Match rules**.
2. At **Everybody starts with**, type 1000.

**Lobby setup**, at the bottom, is what the lobby of a custom game with your mod starts with.

## Where it's played

**On every map** is the usual choice. With **Only on the ones you tick**, your mod can't be chosen on any other map.

## Changes

Everything your mod changes, in words. **Show** leads to the number, and the arrow brings the normal one back. On the
right is what players read in the lobby.

Try it:

1. Click **Changes**.
2. Under **What players read in the lobby**, type a sentence about your mod.
3. Click **Save**.

## Test

**Test** plays your saved mod in a practice game on your own PC. Nobody else is in it, and no server is needed.

Before it starts you can choose the level and the vim you begin with. That is handy for a look at an ultimate or at a
dear item. It counts only for this test.

A test changes nothing else: your mod, your results and your loadouts stay as they are.

## Giving your mod to others

1. Click **Upload**, at the top.

This saves your mod and packs it into one file, a zip. It sends nothing by itself: you give the file to whoever runs the
server you play on. **Show the file** opens the folder it is in, `Dawngate-Data\mod-editor\to-send`.

They unpack the zip into the server's own `mods` folder, allow the mod there and start the server again; the
[server's guide](https://github.com/Aisoga/OpenDawngateServer/blob/main/docs/hosting.md#mods) says how. Then:

- Whoever makes a custom game on that server can choose your mod.
- The players get it from the launcher by themselves. They need no editor.

After a change, click **Upload** again and give them the new zip. The players get the new version the same way.

## When something is marked red

Red means that the number can't work. The line below it says why, and often a button there puts it right. The mark is on
the left side, too, so you find the screen.

You can save a mod with a red number and go on later. It can't be tested, uploaded or played until the number is right;
**Test** and **Upload** lead you to it.

A yellow line is only advice. Your mod works all the same.

## For those who want the file

Everything the editor does ends up in one text file, `mod.json`, in your mod's folder. **Advanced**, at the bottom left,
shows it. There it can only be read and copied.

You can also change the file with a text editor. When the mod is open at that moment, the mod editor notices and
takes the new version, or asks which one to keep. A picture for the lobby goes beside the file as `card.png`, and maps
of your own go into the folder `maps`.
