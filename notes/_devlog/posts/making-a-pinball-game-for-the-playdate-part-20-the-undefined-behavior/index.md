---
publish: true
date: 2026-12-11
title: 'Making a pinball game for Playdate: Part 20, the undefined behavior'
tags:
  - pinball
  - dotmp
  - playdate
  - code
  - performance
  - c
excerpt: What is an undefined behavior? and how can we circumvent it.
s3_path: devlog/making-a-pinball-game-for-the-playdate-part-20-the-undefined-behavior
cover:
  url: 'https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-20-the-undefined-behavior/undefined-behavior-cover.png'
authors:
  - name: Mario
    url: https://merveilles.town/@mario_afk
    mastodon: '@mario_afk@merveilles.town'
mastodon:
  host: merveilles.town
  username: mario_afk
  postId: '117771171122190538'
---

Welcome to this [December adventure](https://eli.li/december-adventure), where I will try to write about the process of making our latest game, [Devils on the Moon Pinball](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/), every day until the 24th of December.

If you enjoy this article, consider [wishlisting our game on Steam!](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/) I will talk more about the PC version of the game in later logs, but every wishlist helps.

---

I started seriously programming in C back in [2024](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-01-the-language), and it has been a surprisingly pleasant experience these last couple of years. The language tends to have a bad rep for its hard-to-catch bugs and manual memory management, but I think I was lucky to find [good](https://mollyrocket.com/#handmade) [resources](https://nullprogram.com/) on [how](https://www.youtube.com/@nicbarkeragain) to [program](https://github.com/EpicGames/raddebugger) in C without a lot of the drawbacks.

One thing I kept hearing about, was the scary **undefined behavior**. I didn't really understand what people were talking about or why it was so bad until recently, while continuing my work [optimizing](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-19-the-slim-struct) our [Playdate](https://play.date/) game.

![undefined-behavior.png](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-20-the-undefined-behavior/undefined-behavior.png)

## How to use a library

I have used a multitude of libraries over my programming career, some good ones, some bad ones, but something I learned some time ago is that if you can avoid using their API then you are going to have an easier time in the future if you want to swap the library for something else or remove it altogether.

In this game project I avoided libraries as much as I could. But one library I have been using from the start is [cute_c2.h](https://github.com/RandyGaul/cute_headers/blob/master/cute_c2.h).

```c
struct v2 { f32 x; f32 y; };
struct circle { v2 p; f32 r; };

static inline c2v c2v_from_v2(struct v2 v) {
	return (c2v){ v.x, v.y };
}

b32 col_circle_to_circle(struct circle a, struct circle b){
	c2Circle c2a = {.p = c2v_from_v2(a.p), .r = a.r};
	c2Circle c2b = {.p = c2v_from_v2(b.p), .r = b.r};
	b32 r        = c2CircletoCircle(c2a, c2b);
	return r;
}
```

Here we are clearly doing more work than we need to, if, for example, I were to adopt `cute_c2`'s `c2v` instead of my `v2` then I wouldn't need to convert the vector each time I want to do a collision check.

```c
struct circle { c2v p; f32 r; };

b32 col_circle_to_circle(struct circle a, struct circle b){
	c2Circle c2a = {.p = a.p, .r = a.r};
	c2Circle c2b = {.p = b.p, .r = b.r};
	b32 r        = c2CircletoCircle(c2a, c2b);
	return r;
}
```

We can do even less if we adopt the `cute_c2` circle structure instead of our own.

```c
b32 col_circle_to_circle(c2Circle a, c2Circle b){
	return c2CircletoCircle(a, b);
}
```

At this point why do we even have a `col_circle_to_circle` function? We can just use `c2CircletoCircle`!

Well, the problem is that we might use other libraries, for example a vector math library, that uses its own 2D vector struct and now we need to handle both.

Some libraries allow you to specify your own 2D vector and use that, like [raymath.h](https://github.com/raysan5/raylib/blob/master/src/raymath.h) that allows you to use a define like `RL_VECTOR2_TYPE` to customize its vector types.

But most libraries don't have that feature so you have to make a choice. And if you are converting from one type to the other either way, it's better to convert to something you have control over.

## Why do we need to convert anyway?

One thing that is annoying is that the two types are exactly the same; the only thing that changes is their name.

```c
struct v2 {float x; float y;};
struct c2v {float x; float y;};
```

So it would be nice if we could just pass our `v2` to any library that has the same type and it would just _work_.

We do have multiple ways we can do this in C:

```c
v2 a = {1, 1};
v2 b = {2, 1};
c2v r = c2Add(*(c2v *)&a, *(c2v *)&b);
v2 sum = *(v2 *)&r;
```

This will work because the layout between `c2v` and `v2` is the same: we cast the address from our v2 vectors to a c2v pointer and then grab its value.

This is called [type punning](https://en.wikipedia.org/wiki/Type_punning), it's when you do something weird to circumvent the type system and in this case it's an **undefined behavior**.

This means that a compiler may point the address of a different type to a different location in memory, because they are free to make weird tricks to optimize code as much as possible.

It's an **undefined behavior** because the C standard doesn't _define_ what should happen when you do this, there is no assurance that the code is going to _behave_ the same on different compilers.

When I started programming in C one recommendation I found was to enable [sanitizers](https://nullprogram.com/blog/2023/10/08/), one of those sanitizers is the Undefined Behavior Sanitizer (**UBSan**). What it does is that if it finds any undefined behavior at runtime, it will stop the program and print the error and where it was found or if you are running in a debugger it will stop there and you can see what triggered it.

The _Playdate_ CPU has an ARM architecture and it's 32-bit, it's common that whichever computer you are using to develop your game is going to be a different architecture. Not only that but you need a specific compiler to generate the Playdate executable. So you might end up with some code that behaves differently on Playdate than how it works on your computer.

_These are the worst kind of bugs._

One way of mitigating this issue is enabling the **UBSan**, I have seen a lot of people who don't bother with it but it always seems to be people who have a lot more experience than me. For example, I didn't know I could even circumvent the type system nor that that could be an issue!

So I prefer to have **UBSan** enabled and find a way to not trigger any undefined behavior.

Another way to do type punning that is not **undefined behavior** is to use `memcpy`:

```c
v2 a = {1, 1};
c2v r;
memcpy(&r, &a, sizeof r);
```

This copies the value from `a` memory region to `r` memory region. The compiler can even optimize this so that it doesn't call `memcpy` at all and just uses the same memory like how we tried before. But that's the compiler's decision.

## Does this even matter?

For the majority of cases, no, it's highly likely that if you use the code I used at the start the compiler is going to optimize it anyway.

But in one case in our game, it made the difference.

```c
static inline c2Poly
poly_to_c2poly(const struct poly *v)
{
	c2Poly r = { .count = v->count };

	for(ssize i = 0; i < v->count; ++i) {
		r.verts[i] = v2_to_c2v(v->verts[i]);
		r.norms[i] = v2_to_c2v(v->norms[i]);
	}
	return r;
}

int
circle_to_poly(struct circle a, struct poly b)
{
	int res = 0;

	c2Circle c2a = cir_to_c2cir(a);
	c2Poly c2b = poly_to_c2poly(&b);
	res = c2CircletoPoly(c2a, &c2b);

	return res;
}
```

It's the same problem, `cute_c2.h` has its own polygon struct, we have our own polygon struct, the layout of the struct is the same, and every time we need to do a check between the ball and a polygon we need to convert the polygon first.

Another problem is that we are passing each polygon by value, so we are creating a copy each time we call `circle_to_poly`; the polygon has a fixed array of 8 vertices and normals.

This code is run in the physics step of our engine, and checking polygons vs the ball is one of the most common tests we do and one of the most expensive.

The fix was simple, pass the polygons by reference and stop converting to the `cute_c2.h` type:

```c
typedef c2Poly poly;

int
circle_to_poly(struct circle a, poly *b)
{
	int res = 0;

	c2Circle c2a = cir_to_c2cir(a);
	res = c2CircletoPoly(c2a, b);

	return res;
}
```

I don't like doing the `typedef` but I don't use polygons for anything else in the game and where I do I just have an API that accepts an array of vertices and how many there are, so I don't even need a poly struct.

```c
bool poly_is_convex(v2 *verts, int count);
```

This ended up saving another **1ms** of frame time, getting us a little closer to 50FPS on rev A Playdates.

We where almost done optimizing, but would continue in the [next adventure](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-21-subdividing-polygons), but meanwhile remember to [wishlist the game on Steam](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/).

---

## Update 22/10/2026

As [Sébastien pointed out](https://mastodon.gamedev.place/@seb_degraff/117772863225982128), UBSan doesn't catch the type punning example! I assumed that it would once I learned it was a Undefined behavior.

You can catch it with the new [TypeSanitizer](https://clang.llvm.org/docs/TypeSanitizer.html) but seems quite new so I don't know how good it works.
