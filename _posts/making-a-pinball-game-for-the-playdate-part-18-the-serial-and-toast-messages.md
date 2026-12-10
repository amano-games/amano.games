---
s3_path: devlog/making-a-pinball-game-for-the-playdate-part-18-the-serial-and-toast-messages
title: 'Making a pinball game for Playdate: Part 18, the serial and toast messages'
tags:
  - pinball
  - dotmp
  - playdate
  - code
  - performance
  - design
excerpt: We use the serial message system in the Playdate to do some automations, and some pinball design talk.
publish: false
date: 2026-12-09
cover:
  url: https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-18-the-serial-and-toast-messages/hint.png
authors:
  - name: Mario
    url: https://merveilles.town/@mario_afk
    mastodon: '@mario_afk@merveilles.town'
mastodon:
  host: merveilles.town
  username: mario_afk
  postId: ''
---

Welcome to this [December adventure](https://eli.li/december-adventure), where I will try to write about the process of our latest game, [Devils on the Moon Pinball](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/).

If you enjoy this article, consider [wishlisting our game on Steam!](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/) I will talk more about the PC version of the game in later logs, but every wishlist helps.

---

After we released the game on March 26 of 2026, we spent the first couple of months [fixing small bugs](https://amano.games/game/devils-on-the-moon-pinball/changelog). The game ran great, especially on Rev B [Playdates](https://play.date/), and nobody to this day has complained about performance, but I still had an itch to keep optimizing, since I'd set some leftover perf work aside to finish the game on time.

The main goal was to get the game running at _50FPS_ on Rev A. At launch it ran at around _35FPS_, or `28.3ms` per frame, so if we wanted it to match Rev B Playdates, I had some work to do!

A lot of the things I did are not groundbreaking or super interesting. It was mostly cleaning up cruft from 2 years of development and fixing some small mistakes.

If you want a more general guide on some optimization tips for the Playdate or are looking for Lua-specific resources, [Squid God has an excellent video on the subject](https://www.youtube.com/watch?v=iGgFoeBv-L8).

And as I said in my [previous posts](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-13-the-performance-tools), the first thing I needed was a [tool](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-15-the-interactive-profiler) that helped me [measure time](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-16-how-to-measure-time) in a precise and accurate manner, well... [sort of](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-17-the-timing-bug).

Now that I had those tools ready, I could start working.

## Automation with serial messages

The first thing I did was to set up a script that would build the game, mount the Playdate, copy the game to the device, eject the device, run the game for a couple of minutes, dump the profiler data into a `.csv`, mount the Playdate again, and copy the profiler report to a folder on my computer.

I have talked about how to write such a script [in the past](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-12-the-bug-hunt), but the new skill I gained was to use the serial command to tell the Playdate to do something, in this case export the `.csv` after a couple of minutes of the game running.

```sh
stty -F /dev/ttyACM0 raw -echo -hupcl
echo 'msg prof_save' > /dev/ttyACM0
```

This is very Linux-specific, but you get the idea: we connect to the Playdate USB serial port, set the connection to be `raw` so that the message is passed as is, `-echo` so that whatever the Playdate prints back is not used in our message, and `-hupcl` so that the port doesn't signal a hangup when the write finishes.

I also learned you can just send the serial messages using the Playdate simulator console. Neat!

I already had a bunch of _actions_ I could trigger in several ways, mainly keyboard shortcuts and the in-game dev menu, so connecting the two wasn't hard.

Now I could compare snapshots of information across changes really easily and make sure my changes weren't making things worse.

I was quite stressed about that possibility because there were some changes I wanted to make (more on those later) that I wasn't sure would make the game faster or slower. And I have read on the Playdate Discord about the dreaded _performance lottery_, where a single-line change can drastically affect how fast your code runs, because it shifts where your code lands in the Playdate's memory.

Thankfully, that never happened to me and I didn't have to do any linker modifications to optimize where my code goes, but at least I know there's always more to squeeze out if I need more performance in the future.

## The toast messages

One of the first things I fixed was our function for drawing the 9-slices on toast messages, which was quite slow.

![9-patch.mp4](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-18-the-serial-and-toast-messages/9-patch.mp4)

I realized early on that this code was slow, and I had the idea to pre-render all the toast messages at the start of the game. I was running out of RAM, so first I tried caching the image only once, the first time the message is shown.

![toast-messages-all.mp4](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-18-the-serial-and-toast-messages/toast-messages-all.mp4)

I normally don't like these solutions because you are doing something slow in a random frame, which can cause frame drops.

I prefer to have a fixed budget on how many things always happen in a single frame. But for this case it seemed to work fine and I figured I could always go back and change it if it became an issue.

What I forgot is that we have another type of toast message that we call _hints_: when a player holds both flippers, it shows the message at the bottom of the screen and tells you the next step of the mission for the table zone you're in. This message doesn't hide until you stop holding both flippers.

The fix was quick: do the same as with the other toast messages and cache the hint image the first time it's shown. But it gives me an excuse to talk about one of my favorite pinball mechanics.

### Where do you put the hint?

First of all, pinball normally has only 3 inputs: a left button, a right button, and the plunger. Well, there's also a secret fourth input, the bump, but we'll talk about that another time.

Pinball is an old game and has evolved quite a bit, and one of my favorite parts is how designers keep coming up with new ways of using these 3 basic inputs.

Holding both flippers works well because at some point in your pinball journey you'll discover you can cradle the ball, and it changes the pace of the game: suddenly there's no pressure to hit the ball like a madman. You can stop, relax, and think about your next move.

![craddle.mp4](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-18-the-serial-and-toast-messages/craddle.mp4)

As with any other game where you have to think a couple of moves ahead, what you want is information, and sometimes that information can be hard to parse in a table full of lights and bright colors. And as a designer, how do you hint to someone where they need to hit next, if you already have 10 flashing arrows pointing to different targets?

Well, pinball tables normally have a screen where they try to put the most relevant information. You can put a message in there and hope that the player reads it, but they won't look up and risk losing the ball.

You can show the message when they're cradling the ball, which you can detect because they're holding a flipper, but what if you have limited space and the information on the screen is already valuable, like the score and how many balls you have left? Then the player should have a way to choose the information they find relevant.

If they hold both flippers, that's an _unnatural_ action that doesn't happen under normal gameplay but is super easy to do when you are already holding one of the flippers. Now you can map that action to anything you want!

![hint.mp4](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-18-the-serial-and-toast-messages/hint.mp4)

It's not perfect. It has really low discoverability, especially in our game, as we don't tell the player anywhere they can do this, and by the time you find it you probably know all the hints already. But it doesn't hurt, and it's a mechanic I love and wanted to use somehow. If we ever make another pinball game, maybe we'll find a better use for it.

But in the meantime, remember to [wishlist the game on Steam](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/), and see you in the next adventure.
