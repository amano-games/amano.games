---
s3_path: devlog/making-a-pinball-game-for-the-playdate-part-16-how-to-measure-time
title: 'Making a pinball game for Playdate: Part 16, how to measure time'
tags:
  - pinball
  - dotmp
  - playdate
  - code
  - c
  - performance
excerpt: How can you measure time on the Playdate with accuracy and precision.
publish: true
date: 2026-12-07
cover:
  url: https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-16-how-to-measure-time/clock.png
authors:
  - name: Mario
    url: https://merveilles.town/@mario_afk
    mastodon: '@mario_afk@merveilles.town'
mastodon:
  host: merveilles.town
  username: mario_afk
  postId: '117747755028170020'
---

Welcome to this [December adventure](https://eli.li/december-adventure), where I will try to write about the process of our latest game, [Devils on the Moon pinball](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/).

If you enjoy this article consider [wishlisting our game on Steam!](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/) I will talk more about the PC version of the game in later logs, but every wishlist helps.

---

My original plan was to write every day until December 26. From previous years I knew that probably wouldn't happen, but I wasn't expecting to fail so soon!

On Friday I started writing a list of the changes I made and how they affected the game's performance. While writing it, I decided to take one more measurement and realized we had a problem. But before we can talk about that, we need to talk about how to measure time on the [Playdate](https://play.date/).

## How to measure time

![clock.png](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-16-how-to-measure-time/clock.png)

When I was [writing my profiler](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-14-the-instrumentation-profiler), I fell into a rabbit hole on how to measure time, I learned from [Computer, Enhance!](https://www.computerenhance.com/) and from [sokol-time.h](https://github.com/floooh/sokol/blob/master/sokol_time.h) about the high precision timers available on desktop APIs.

In Playdate we have two APIs to measure time, one that allows us to measure time accurately and one that allows us to measure time with precision, but sadly, none that does both.

### Millisecond precision

The first one is `getCurrentTimeMilliseconds`, from the documentation:

> ```c
> unsigned int playdate->system->getCurrentTimeMilliseconds(void)
> ```
>
> Returns the number of milliseconds since…​some arbitrary point in time. This should present a consistent timebase while a game is running, but the counter will be disabled when the device is sleeping.

The good thing about this function is that it returns an **unsigned int**. The Playdate has a _32-bit CPU_ so the returned int is 32 bits, which means that the max number of milliseconds it can return is **4,294,967,295**. Therefore a clock would have to run for **49.7** days before the time wraps around.

#### The wrap

The wrap happens because a 32-bit unsigned integer can't store a value greater than **4,294,967,295**. If you add to it, the value wraps around to 0.

```c
unsigned int clock = 4294967295;
clock += 1;
// clock = 0
```

It's important to know what happens when you get to the limit and how a number wraps, but it is uncommon for a program or a game to run for **49.7** days non-stop.

Not only that but there is a cool property of unsigned integers in C and it's that they work with [modular arithmetic](https://en.wikipedia.org/wiki/Modular_arithmetic).

For our purposes, this means that when you subtract two timestamps the time that has passed is correct even when a wrap has happened.

```c
unsigned int t0 = 0;
unsigned int t1 = 10;
unsigned int delta = t1 - t0;
// delta = 10

unsigned int t0 = 4294967295;
unsigned int t1 = 9;
unsigned int delta = t1 - t0;
// delta = 10
```

So even if you are measuring time after **49.7** days, you can still correctly calculate how much time has passed between two timestamps.

The problem is that millisecond accuracy may not be enough.

If your game runs at 50 frames per second, each frame has a budget of _20 milliseconds_. You normally have hundreds or thousands of little systems that run during that 20 millisecond window. Any function could take a lot less than a full millisecond to run. And if you want to measure how much time it takes to run a single system it could take anywhere between _.0001 milliseconds_ and _1 full millisecond_ and you wouldn't have a way to know.

So for our profiler it wasn't enough, but if you don't need sub-millisecond precision (for example, for gameplay timers), `getCurrentTimeMilliseconds()` is a great option.

### Microsecond precision

If there was a function like `unsigned int getCurrentTimeMicroseconds`, the maximum time before a wrap would be 71.6 **minutes** instead of 49.7 **days**. That's a big difference! And it makes a wrap during a play session much more likely. But as we saw before this is not really a problem for our profiler as we just care about time between two timestamps and that stays correct even after a wrap.

We do have a microsecond timing function on the Playdate, from the documentation:

> ```c
> float playdate->system->getElapsedTime()
> ```
>
> Returns the number of seconds since `playdate.resetElapsedTime()` was called. The value is a floating-point number with microsecond accuracy.

The problem is that instead of an unsigned int timestamp we get a 32-bit floating-point number. I learned the hard way why this is a **bad idea** but I will write about that adventure on a future post, for now you can read this excellent post by [Tom Forsyth](https://tomforsyth1000.github.io/blog.wiki.html#%5B%5BA%20matter%20of%20precision%5D%5D) on the subject.

Because of how floating point numbers work, a number has more precision the closer it is to 0. So the more time passes, the bigger the gap between two representable timestamps gets:

| Elapsed time  | Gap size       |
| ------------- | -------------- |
| 1 – 2 s       | 0.12 µs        |
| 8 – 16 s      | 0.95 µs        |
| 32 – 64 s     | 3.8 µs         |
| 2.1 – 4.3 min | 15 µs          |
| 17 – 34 min   | 122 µs         |
| 2.3 – 4.6 h   | 977 µs (~1 ms) |
| 18 – 36 h     | 7.8 ms         |
| 3 – 6 days    | 31 ms          |

After 2 hours it's not worth using this function because we have less precision than using the millisecond API.

The general recommendation is to call `resetElapsedTime()` before making any important measurement. So I decided to reset the time calling `resetElapsedTime()` at the start of every frame.

The precision of the timer stays around `.12us` which is more than enough for the profiler.

It's not ideal, since we are doing more work than an **unsigned int** API would need, which is why I [requested a way to access a high precision counter](https://devforum.play.date/t/similar-api-to-queryperformancecounter/25072). But it's good enough.

Or so I thought...

But this post is getting long again, so I will tell you all about it in the [next adventure](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-17-the-timing-bug). Meanwhile remember to [wishlist the game on Steam](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/).
