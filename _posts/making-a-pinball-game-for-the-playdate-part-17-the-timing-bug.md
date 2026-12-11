---
s3_path: devlog/making-a-pinball-game-for-the-playdate-part-17-the-timing-bug
title: 'Making a pinball game for Playdate: Part 17, the timing bug'
tags:
  - pinball
  - dotmp
  - playdate
  - code
  - c
  - performance
excerpt: How we found a 0.4ms bug on the Playdate OS.
publish: true
date: 2026-12-08
cover:
  url: https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-17-the-timing-bug/graph.png
authors:
  - name: Mario
    url: https://merveilles.town/@mario_afk
    mastodon: '@mario_afk@merveilles.town'
mastodon:
  host: merveilles.town
  username: mario_afk
  postId: '117752684652842557'
---

Welcome to this [December adventure](https://eli.li/december-adventure), where I will try to write about the process of our latest game, [Devils on the Moon pinball](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/).

If you enjoy this article, consider [wishlisting our game on Steam!](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/) I will talk more about the PC version of the game in later logs, but every wishlist helps.

---

I thought I had an accurate way to [measure time](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-16-how-to-measure-time) on the [Playdate](https://play.date/). I started writing a devlog article with a list of changes I made to get to 50FPS and decided to take one last measurement on my rev B Playdate.

If you didn't know, there are two main hardware revisions of the Playdate; everyone in the community calls them rev A and rev B. You can read more about it on the [Playdate wiki](https://www.playdate-wiki.com/wiki/Hardware).

The important part for us is that rev B can sometimes be significantly faster than rev A. It's common for someone to push the Playdate to its limits, carefully tune their game on the device they own, release it, and then find players reporting lag on theirs.

Something that makes it especially difficult to test is that it's really hard to get a rev A Playdate as the parts are discontinued and all new Playdates use the rev B CPU.

Fortunately here at Amano we have two rev A Playdates, so we always test on our rev A Playdates and assume the game will run fast enough on the rev B.

So when I tested the game on my rev B Playdate I was surprised to see that it was running at a consistent 49FPS whereas the rev A Playdate was running at 50FPS. My first thought was that maybe the rev B Playdate was going over the frame budget for some mysterious hardware reason, or maybe the screen on my rev B Playdate just updates slower than my rev A Playdate and that is that.

Another possibility was that my FPS counter was wrong. The Playdate SDK has its own FPS counter, but I avoid using it because I want to depend on the SDK as little as possible so porting is easier.

I turned on the SDK frame counter and it showed a consistent 50FPS, and the hunt began.

## Another bug hunt

I added a couple of lines to log how long a frame was taking and sure enough it was logging that every frame was taking around 20.42 milliseconds. This was weird because once again the SDK FPS counter was showing 50FPS.

Not only that, but I was measuring time in the most accurate way possible, calling `getElapsedTime()` and then `resetElapsedTime()` at the start of the frame, so that the measurement stayed accurate even after long runs. Then I converted the time passed to microseconds as a `u32` and added it to a `u64` counter that accumulates the microseconds between frames.

```c
#define MILLION_F32 1e6f

static u64 monotonic_us;

void update(){
	f32 elapsed_s = getElapsedTime();
	u32 elapsed_us = (u32)(elapsed_s * MILLION_F32 + 0.5f);
	monotonic_us += elapsed_us;
	resetElapsedTime();
}

u64 getElapsedTimeUs(){
	f32 partial_s  = getElapsedTime();
	u32 partial_us = (u32)(partial_s * MILLION_F32 + 0.5f);
	return monotonic_us + partial_us;
}
```

This way I had a super accurate microsecond timestamp and I don't have to worry about it wrapping any time soon. It is way more work than I'd like, especially since `getElapsedTimeUs()` is called a [lot in my profiler](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-15-the-interactive-profiler) but I have already explained [why it was necessary](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-16-how-to-measure-time).

I double-checked my code and it looked fine. I had another way to test how much time had passed so I compared the accumulated monotonic clock to the value from `getCurrentTimeMilliseconds()`.

And there it was, the clocks kept drifting further apart. Every frame my clock was measuring more time than had actually passed.

At this point I was sure it was an OS bug, so I started working on a minimal reproduction.

I noticed an important detail, it only happened once after resetting the clock. And after testing a little bit more it always happened during the first millisecond.

So to test I wrote a small function:

```c
#define SPIN_US      1500

void measure(){
	resetElapsedTime();
	first_us         = elapsed_us_get();
	jump_us          = 0;
	jump_at          = 0;
	uint32_t prev    = first_us;
	reads_n          = 0;
	reads[reads_n++] = first_us;

	while(prev < SPIN_US) {
		uint32_t t = elapsed_us_get();
		if(reads_n < READS_MAX) { reads[reads_n++] = t; }
		if(t > prev && t - prev > jump_us) {
			jump_us = t - prev;
			jump_at = prev;
		}
		if(t > prev) { prev = t; }
	}
}
```

Each frame I call this function where I reset the timer and go into a loop measuring time until **1.5ms** has passed. If there is a big jump between measurements I store it and then draw it to the screen.

![graph.png](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-17-the-timing-bug/graph.png)

The bug doesn't happen if we don't reset the timer so there is something wrong happening when `resetElapsedTime` is called.

For now I chose to reset the timer only after 16 seconds so that the error happens less often.

I have no idea why it happens but it happens every time. It also happens on _rev A_ but the reason I didn't notice it there is that the display actually seems to refresh a little faster, around `19.6ms` per frame and the error turned that into `20ms`.

The bug report is up on the [devforum](https://devforum.play.date/t/inaccurate-getelapsedtime-after-resetelapsedtime/26628) so you can check out the small project to reproduce the error.

I hope it gets fixed soon, but in the meantime remember to [wishlist the game on Steam](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/), and see you in the next adventure.
