---
s3_path: devlog/making-a-pinball-game-for-the-playdate-part-14-the-profiler
title: 'Making a pinball game for Playdate: Part 14, the instrumentation profiler'
tags:
  - pinball
  - devils-on-the-moon-pinball
  - playdate
  - programming
  - profiler
  - performance
excerpt: There was no other option but to write our own profiler.
publish: false
date: 2026-12-02
cover:
  url: https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-14-the-profiler/inclusive-vs-exclusive.svg
authors:
  - name: Mario
    url: https://merveilles.town/@mario_afk
    mastodon: '@mario_afk@merveilles.town'
mastodon:
  host: merveilles.town
  username: mario_afk
  postId: ''
---

Welcome to this [December adventure](https://eli.li/december-adventure), where I will try to write about the process of our latest game, [Devils on the Moon pinball](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/). This post is a [continuation on my previous post](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-13-the-performance-tools) on how we improved performance for the Playdate version of the game.

If you enjoy this article consider [wishlisting our game on Steam!](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/) I will talk more about the PC version of the game in later logs, but every wishlist helps.

---

# Computer, Enhance!

When we were getting ready for release, we wanted to improve the frame rate. We were at around 45fps and the goal was a consistent 50fps.

So based on my [previous experiments](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-01-the-language) I decided to start the [Computer, Enhance!](https://www.computerenhance.com/) course.

> _It’s designed to bring you up to speed on how modern CPUs work, how to estimate the expected speed of performance-critical code, and the basic optimization techniques every programmer should know._

I highly recommend it!

In the prologue Casey talks about the _5 multipliers_, 5 concepts that can drastically improve or decrease software performance.

The first one, **waste**, is the most valuable for [Playdate](https://play.date/). It explains how many CPU instructions different languages generate. Casey compares _Python_ to _C_ and shows how much waste there is just in adding two numbers.

The **Playdate** doesn't support Python, but it does support _Lua_, and even though Lua is leaner than _Python_, it's really hard to keep that waste in check.

So if you have been curious about why _C_ is supposedly so much faster than _Lua_ I think Casey explains it really well!

The other 4 _multipliers_ are a little bit harder to explain and some of them don't apply to the Playdate at all, like multithreading. But having an understanding of these other factors is still useful.

Section 2 of the course is **basic profiling** where Casey goes step by step writing an instrumentation profiler from scratch.

# Writing a profiler

The basics of writing an instrumentation profiler are easy, you take a time sample `t0` at the start of whatever you want to measure and then another time sample at the end `t1` then you subtract them and get the time it took to run that code. This is enough if you have a single block of code you want to measure. But really quickly this kind of code gets annoying to manage when you want to sample more things.

![slow_function-01.excalidraw.svg](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-14-the-profiler/slow_function-01.excalidraw.svg)

```c
void slow_function(){
	float t0 = playdate->system->getElapsedTime();

	// bunch of slow code

	float t1 = playdate->system->getElapsedTime();
	printf("the slow function took %0.2f seconds", t1 - t0);
}
```

A good instrumentation profiler needs to make adding new zones really simple. Otherwise I'll be too lazy to add them, and it'll be harder to gather the data I need.

Casey shows a trick using C++ destructors where you can add a single line `prof_start("name of the zone")` for example to the block of code you want to measure, and C++ will automatically call a function when that block of code ends, measuring the `t1` and storing the data.

Sadly C doesn't have this feature so if I want to add a new zone I need to make sure that I add a `prof_start()` `prof_end()` pair. In the future this will be easier when C gains support for [defer](https://thephd.dev/c2y-the-defer-technical-specification-its-time-go-go-go), and there are a [couple of ways to do it now](https://antonz.org/defer-in-c/), but since I'm the only programmer on the project, I don't mind opening and closing zones by hand, the _amano®_ way.

Another characteristic of a good instrumentation profiler is that it needs to be easy to completely turn off. It's the same as with adding zones easily, if you have to clean up your code every time you've finished measuring something, you'll stop measuring your code.

In C this is really easy as you can just use a macro that will literally remove all the code related to the profiler.

```c
#if defined(PROF)
#define prof_start(name) prof_start_internal(name, idx)
#else
#define prof_start(name)
#endif

void prof_start_internal(char * name, int idx){
	zones[idx].t0 = getTime();
}
```

Another characteristic of a good instrumentation profiler is that it needs to have as little overhead as possible. If your measuring code takes longer than the code you are measuring, it's worthless. And if adding many zones makes your project unusable then it's also worthless.

On **Computer, Enhance!** Casey [shows how to use RDTSC (Read timestamp counter)](https://www.youtube.com/watch?v=pZ0MF1q_LUE) instruction to measure time. It's a CPU instruction that returns a super precise and cheap timestamp that we can use to measure performance. Casey describes it as:

> _RDTSC is very useful because it's available everywhere, you can always count on RDTSC to be something that a processor supports if it's an x86 processor at all._

Well bad news for us because the **Playdate** is not a x86 processor it is an ARM processor, it does have however a similar instruction `DWT->CYCCNT` that the Playdate uses under the hood for `getElapsedTime()` but in userland we don't have access to this register so we are stuck with `getElapsedTime()`, which [has a couple of downsides](https://devforum.play.date/t/similar-api-to-queryperformancecounter/25072).

So if you are someone from Panic reading this, **please** consider adding support for it!

I quickly realized that it's also helpful to be able to turn on/off sections of my profiled zones, so I do something like this.

```c
#if defined(PROF_HUD)
#define prof_hud(a)    prof_block(a)
#define prof_hud_end() prof_block_end()
#else
#define prof_hud(...)
#define prof_hud_end()
#endif

#if defined(PROF_PYS)
#define prof_pys(a)    prof_block(a)
#define prof_pys_end() prof_block_end()
#else
#define prof_pys(...)
#define prof_pys_end()
#endif
```

So if I'm focusing on optimizing the HUD code I can just turn off all the other zones.

One thing you might have noticed is that the `prof_start_internal` function has a second param, the index of the zone where it's supposed to save the information, there are a couple of ways of doing this.

What we need is a unique ID that increases every time we use it. Turns out most C compilers support the [`__COUNTER__`](https://open-std.org/jtc1/sc22/wg21/docs/papers/2026/p3384r1.html) macro, which works perfectly for that.

```c
#define prof_start(name) prof_start_internal(name, __COUNTER__)
```

_This only works for a single compilation unit and single-threaded code._

So we have an easy way to record how long it takes to run some code, an easy way to add new zones and a way to disable them quickly.

The next problem you might encounter is that a program works like a stack and normally you want to measure how long a function takes to run, and also distinguish that from how long its children take.

This difference is called exclusive/inclusive timing. Exclusive time is how long the function took minus its measured children. Inclusive time includes its children.

![inclusive-vs-exclusive.svg](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-14-the-profiler/inclusive-vs-exclusive.svg)

This gets quite complicated if you are trying to measure recursive code. But Casey shows a neat trick to handle all these edge cases.

We need an array of _frames_ that is the size of our deepest callstack.

```c
#define MAX_ZONES 250
#define MAX_FRAMES 64

struct frame {
	int zone_idx;
	int parent_idx;
	int start;
	int prev_inclusive;
};

struct profiler {
	struct zone zones[MAX_ZONES];
	struct frame frames[MAX_FRAMES];
};
```

Then, when we start _recording_ a zone, we save the zone's inclusive total and record who its parent is.

```c
// prof_start
profiler.frames[profiler.frame_count++] = (struct frame){
	.zone_idx = idx,
	.parent_idx = profiler.parent_idx,
	.prev_inclusive = zone.inclusive,
	.start = getElapsedTime(),
};
profiler.parent_idx = idx;
```

And when we close the zone:

```c
// prof_end
struct frame *frame = &profiler.frames[--profiler.frame_count];
int elapsed         = getElapsedTime() - frame->start;
profiler.parent_idx = frame->parent_idx;

parent_zone.exclusive -= elapsed;
zone.exclusive += elapsed;
zone.inclusive = frame->prev_inclusive + elapsed;
++zone.hit_count;
```

So we subtract the children's time from the parent's exclusive time, which handles nesting and recursive code. If you want a better explanation on how this works give [Computer, Enhance!](https://www.computerenhance.com/) a try.

The neat thing about doing this myself is that I have complete control over how things work. If I know I'm not going to record more than 250 zones in my game I can just declare that as the array capacity. I can even save some memory by using 16 bits for the indexes. Compressing information to the bits that I actually need.

By the end of development we were using almost all the 16 MB of RAM available on the device. So much so that players who left the game open and put their Playdate to sleep saw it crash after a while. [A later OS patch fixed this](https://sdk.play.date/changelog/#_3_0_5).

So now we have a way to measure any part of our code in a really simple way. But how useful is it really?

In _Computer, Enhance!_ this works because they are measuring parsing a JSON file a single time. The program boots up, parses a JSON file, measures how long each section takes, records how many times each function was called and with that you can have a pretty good idea on how long it takes to run your program and which parts are slow.

In our case, it's not that helpful. It gives us a single value for a function that can run at least **200** times a second, and it varies a lot depending on what was the state of our game at any given time. Not only that but if we try to draw this value to the screen it changes so much that it's impossible to read.

In one of the last videos about making a profiler Casey mentions that this is not well suited for games, but that in the [August 2004 Game Developer Magazine](https://archive.gamehistory.org/item/253f9dd6-1460-4cf1-afd9-1a316acb6d68) issue [Sean Barrett](https://nothings.org/) published the implementation of an **Interactive profiler** called [IProf](https://silverspaceship.com/src/iprof/).

![iprof-original.png](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-14-the-profiler/iprof-original.png)

But this post is a little bit long already, so once again, [wishlist the game on Steam](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/) and see you on the next adventure.
