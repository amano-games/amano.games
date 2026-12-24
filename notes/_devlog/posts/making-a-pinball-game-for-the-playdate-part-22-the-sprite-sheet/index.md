---
publish: false
title: 'Making a pinball game for Playdate: Part 22, the sprite sheet'
date: 2026-12-24
excerpt: How the orientation of an image can drastically improve performance.
tags:
  - pinball
  - dotmp
  - playdate
  - code
  - performance
  - c
cover:
  url:
authors:
  - name: Mario
    url: https://merveilles.town/@mario_afk
    mastodon: '@mario_afk@merveilles.town'
mastodon:
  host: merveilles.town
  username: mario_afk
  postId: ''
s3_path: devlog/making-a-pinball-game-for-the-playdate-part-22-the-sprite-sheet
---

Welcome to this [December adventure](https://eli.li/december-adventure), where I will try to write about the process of making our latest game, [Devils on the Moon Pinball](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/), every day until the 24th of December.

If you enjoy this article, consider [wishlisting our game on Steam!](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/) I will talk more about the PC version of the game in later logs, but every wishlist helps.

---

Since the beginning of this performance pass, I had the idea to change something in our engine that might help in speeding up drawing sprites on the screen.

The Playdate has a concept of [image tables](https://sdk.play.date/3.1.2/#C-graphics.imagetable), they are basically a group of images that the SDK let's you access using grid coordinates or a sequence number.

Our game only needed this for animation purposes so when I started working in the engine, and as I wanted to do everything myself, I decided to not try to copy the SDK one to one.

At the end of the day this concept is really similar to a sprite sheet and if Jp and I agreed from the beginning that all images were going to follow some conventions we could simplify things a lot.

In this devlog were I wrote on how our animation system works I had this line of code

```c
int animation_frame = animation_get_frame(animation);
int w = cell_width;
int h = cell_height;
struct tex_rec sprite = {
	.x = animation_frame * w,
	.h = h,
	.w = w,
	.h = h,
};
```

![[sprite-sheet-info.gif]]

Every time I typed a code similar to this I cringed a little, but when you are in the middle of making a game sometimes it's easier to be sloppy with your code.

The main problem is the hardcoded assumption that all sprites sheets would be a horizontal strip, that made sense when we started the project because it felt like the most natural way to see an animation, reading direction and all that.

But computers don't care about what feels more natural to us, and something happens when we try to visualize how the memory behaves in this situation.

Memory is layed out in a linear array

![[sprite-sheet-memory.gif]]
