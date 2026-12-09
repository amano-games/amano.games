---
s3_path: devlog/making-a-pinball-game-for-the-playdate-part-18-the-serial-and-toast-messages
title: 'Making a pinball game for Playdate: Part 18, the serial and toast messages.'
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
  url: https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-18-the-serial-and-toast-messages
authors:
  - name: Mario
    url: https://merveilles.town/@mario_afk
    mastodon: '@mario_afk@merveilles.town'
mastodon:
  host: merveilles.town
  username: mario_afk
  postId: ''
---

Welcome to this [December adventure](https://eli.li/december-adventure), where I will try to write about the process of our latest game, [Devils on the Moon pinball](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/).

If you enjoy this article consider [wishlisting our game on Steam!](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/) I will talk more about the PC version of the game in later logs, but every wishlist helps.

---

After we released the game on March 26 of 2026, we spent the first couple of months [fixing small bugs](https://amano.games/game/devils-on-the-moon-pinball/changelog). The game ran great, especially on Rev B [Playdates](https://play.date/), and nobody to this day has complained about performance, but still I had an itch to continue my optimization changes because I had some leftover work which I left alone in order to ship the game on time.

The main goal was to manage to make the game run at _50FPS_ on Rev A, when the game launched it was running at around _35FPS_ or `28.3ms` per frame, that means if we wanted to run the same as in Rev B Playdates I had some work to do!

A lot of the things I did are not groundbreaking or super interesting but more cleaning up some cruft I had from 2 years of development and some small mistakes.

If you want a more general guide on some optimization tips for the Playdate or are looking for Lua specific resources, [Squid God has an excellent video on the subject](https://www.youtube.com/watch?v=iGgFoeBv-L8).

And as I said in my [previous posts](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-13-the-performance-tools) the first thing I needed was a [tool](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-15-the-interactive-profiler) that helped me [measure time](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-16-how-to-measure-time) in a precise and accurate manner, well... [sort of](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-17-the-timing-bug).

Now that I had those tools ready I could start working.

## Automation with serial messages

The first thing I did was to set up a script that would build the game, mount the Playdate, copy the game to the device, eject the device, run the game for a couple of minutes, dump the profiler data into a `.csv`, mount the Playdate again, and copy the profiler report to a folder in my computer.

I have talked about how to write such a script [in the past](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-12-the-bug-hunt), but the new skill I gained was to use the serial command to tell the Playdate to do something, in this case export the `.csv` after a couple of minutes of the game running.

```sh
stty -F /dev/ttyACM0 raw -echo -hupcl
echo 'msg prof_save' > /dev/ttyACM0
```

This is highly Linux specific but you get the idea, we connect to the Playdate USB serial port, set the connection to be `raw` so that the message is passed as is, `-echo` so that whatever the Playdate prints back is not used in our message, and `-hupcl` so that whenever a printf finishes writing the port doesn't signal a hangup.

I also learned you can just send the serial messages using the Playdate simulator console, neat!

I had a bunch of _actions_ already set up that I have a bunch of ways of calling, mainly using keyboard shortcuts and the in-game dev menu, so connecting the two wasn't hard.

Now I could compare snapshots of information across changes really easily and make sure my changes weren't making things worse.

I was quite stressed about that possibility because there were some things I wanted to do that I will go into more detail later that I wasn't really sure if they would make the game faster or slower. And I have read on the Playdate Discord of the dreaded _performance lottery_ when a single line change could affect drastically how fast your code runs because it may place your code in a slower part of the Playdate memory.

Thankfully that never happened to me and I didn't have to do any linker modifications to optimize where my code goes, but at least I know there are always more places to scratch if I need more performance in the future.

## The toast messages

One of the first things I fixed is that we have a function that is quite slow to draw 9-slices on our toast messages.

I realized early on that this code was slow so for the released version of the game I had this idea to pre-render at runtime all the toast messages with their text at the start of the game and use that instead of drawing the 9-slice and the text every frame a toast message was visible on the screen.

Turns out it was enough to just draw the toast message once whenever the message is set for the first time.

I normally don't like these solutions because then you can have one single slow frame that can cause a frame drop, so I prefer to have a fixed budget on how many things happen in a single frame. But for this case it seemed to work fine and I figured I could always go back and change it if it became an issue.

What I forgot is that we have another toast message that we call _hints_ where you can hold both flippers and it will tell you what's the next step of the mission in the table zone you are on. And this message doesn't hide until you stop holding both flippers.

### Where do you put the hint?

This is one of my favorite pinball mechanics, first of all pinball normally has only 3 inputs, a button to the right, a button to the left and the plunger, well it has a secret input, the bump, but we will talk about that in another time.

Pinball is an old game and has evolved quite a bit, and one of my favorite parts is how designers keep coming up with new ways of using these 3 basic inputs.

In this case it's good because of a couple of things, at some point in your pinball journey you are eventually going to discover that you can cradle the ball, it's such a change of pace of the game because you suddenly realize there is no real pressure to hit the ball like a madman all the time, you can just stop, relax, and think about your next move.

As with any other game where you have to think a couple of moves ahead, what you want is information, and sometimes that information can be hard to parse in a table full of lights and bright colors. And as a designer how do you hint to someone where they need to hit next if you already have 10 flashing arrows pointing to different hit targets.

Well pinball tables normally have a screen where they try to put the most relevant information. You can put a message in there and hope that the player reads it, but they are not going to move their head and look up and risk losing the ball.

You can show the message when they are cradling a ball which you can detect by the player holding the input, but what if you have limited space and the information in the screen is already valuable, like the score and how many balls you have left. Then the player should have the choice to show the information they find relevant.

Well if they hold both flippers that's an _unnatural_ action that doesn't happen under normal gameplay but super easy to do when you are already holding one of the flippers. Now you can map that action to anything you want!

It's not perfect, it has really low discoverability, especially in our game, and when you discover this mechanic you probably already know all the hints we show you, but it doesn't hurt either, and it's a mechanic that I love and wanted to use somehow, probably if we ever do another pinball game we will find a better use for it.

But in the meantime remember to [wishlist the game on Steam](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/), and see you in the next adventure.
