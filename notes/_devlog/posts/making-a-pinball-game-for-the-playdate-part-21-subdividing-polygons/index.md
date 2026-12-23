---
publish: true
title: 'Making a pinball game for Playdate: Part 21, subdividing polygons'
date: 2026-12-22
excerpt: Improve performance by doing dividing polygons amano.
tags:
  - pinball
  - dotmp
  - playdate
  - code
  - performance
  - c
cover:
  url: https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-21-subdividing-polygons/poly-decomp-cover.png
authors:
  - name: Mario
    url: https://merveilles.town/@mario_afk
    mastodon: '@mario_afk@merveilles.town'
mastodon:
  host: merveilles.town
  username: mario_afk
  postId: '117833493739759741'
s3_path: devlog/making-a-pinball-game-for-the-playdate-part-21-subdividing-polygons
---

Welcome to this [December adventure](https://eli.li/december-adventure), where I will try to write about the process of making our latest game, [Devils on the Moon Pinball](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/), every day until the 24th of December.

If you enjoy this article, consider [wishlisting our game on Steam!](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/) I will talk more about the PC version of the game in later logs, but every wishlist helps.

---

One thing I was pretty confident about was my [broad phase collision detection](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-05-the-spatial-partition), but after [measuring how much frame time](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-15-the-interactive-profiler) it was taking I realized there were some improvements I could do.

## Authoring geometry

To design the pinball table layout we use [Tiled](https://www.mapeditor.org/), and as I [wrote previously](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-03-the-first-level-editor), something we had with the first level editor we used, the [Code & Web Physics Editor](https://www.codeandweb.com/physicseditor), was that it automatically subdivided polygons on export making sure they are **convex** polygons.

This is important because it's way easier and faster to check collision between convex polygons than concave. So our physics engine only supports convex polygons and it would be annoying to have to be sure your polygon is convex while designing the table.

When we migrated to Tiled I used their JS API and [this library](https://github.com/schteppe/poly-decomp.js) to auto subdivide the polygons in a similar way.

But when we started working on the secret [Catchadiablos Pinball](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-%3F%3F-the-secret-project), I didn't want to copy over the whole JS plugin I made for Tiled. It was supposed to be a quick and dirty plugin that I would eventually migrate away from. So I figured it couldn't be too hard to do it in C.

## How to decompose a polygon

Subdividing a polygon into **convex** sub-polygons is called _polygon decomposition_ or _convex partitioning_, and there are a ton of algorithms with various results, you can see some in them in this [library](https://github.com/ivanfratric/polypartition). The plan was to implement the algorithm and maintain it myself, so I wanted something simple.

Luckily [Real-Time Collision Detection by Christer Ericson](https://realtimecollisiondetection.net/books/rtcd/) is here for the rescue, again. One algorithm the book recommends is to start triangulating by [ear clipping](https://en.wikipedia.org/wiki/Polygon_triangulation#Ear_clipping_method).

![ear-clipping.svg](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-21-subdividing-polygons/ear-clipping.svg)

An _ear_ is when one edge between two vertices is completely inside a polygon. And every simple non triangle polygon has at least two ears.

So you can **cut** the first ear, find the next one and repeat until you have a list of triangles instead of a polygon.

It gets a little more complicated if you have polygons with holes but we didn't so it didn't matter for us.

Something that I didn't have the intuition when starting the project is that testing triangles vs testing convex polygons is not always cheaper and can even be slower so the next step is to convert that list of triangles into convex polygons.

One way to do it is with the [Hertel–Mehlhorn](https://link.springer.com/chapter/10.1007/3-540-12689-9_105) algorithm that once you have a list of triangles you check each triangle diagonal and if you can remove it without creating a **concave** polygon, you remove it.

![decomp-01.mp4.mp4](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-21-subdividing-polygons/decomp-01.mp4.mp4)

And for a while this worked really well.

But when I was optimizing the game, I realized there was a problem.

## The Grid visualization

Sometimes our game would slow down because a single cell in our grid partition contained too many polygons, so our physics system had to check a lot of polygons in a single frame.

I quickly made a tool to help us visualize this.

![grid-heatmap.mp4.mp4](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-21-subdividing-polygons/grid-heatmap.mp4.mp4)

It's not the easiest tool to visualize but it was good enough to find saturated cells.

After reviewing the areas with the saturated grid cells we found out that this was caused by polygons that were being subdivided in a non optimal way for our physics engine. Like this one.

![decomp-02.mp4.mp4](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-21-subdividing-polygons/decomp-02.mp4.mp4)

Another problem was that if we had a really long polygon it occupied a lot of cells in the grid, so when the ball was checking one cell grid it ended up checking more polygons than what it needed to.

![decomp-03.mp4.mp4](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-21-subdividing-polygons/decomp-03.mp4.mp4)

So we had a couple of options, we could spend some time implementing a different algorithm to subdivide the polygons in a more optimal way or we could just subdivide them amano®.

When I was investigating this I found an [article by Erin Catto](https://box2d.org/posts/2020/04/stuck-inside/) who says:

> _In my opinion the human touch on collision authoring often leads to a superior result_

At this point the layout of the table was mostly finished and we were working on performance not design, so subdividing the few polygons that were causing issues was not a big deal.

Recently I was trying to optimize the game to get it to run at 50FPS on Rev A Playdates, and found a couple of polygons I could subdivide by hand further. So I did, and something interesting started to happen.

## Entities and their collision

Something that I had to handle from the start is what do we do when we subdivide a polygon?

The polygon is the _collision shape_ of a _rigid body_ which is a _component_ of an _entity_. When we subdivide the polygon we can store it in the same rigid body therefore having an array of collision shapes per rigid body, or making a new entity and putting the new polygon there.

![entity-decomposition.excalidraw.svg](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-21-subdividing-polygons/entity-decomposition.excalidraw.svg)

At first, making a new entity sounded like the simplest option but it has a couple of drawbacks. We have a unique Id that comes from **Tiled**, so generating a new entity would mean also generating a new ID and any connection that happened based on the ID would be lost or needed to be handled.

So the next option is to allow each rigid body to have an array of collision shapes instead of a single one. If you are doing manual memory management you will quickly realize, that the easiest approach most of the time is to have a pool of elements which are all the same size.

So when we started subdividing the polygons I added a log line that would tell me how many collision shapes was the max we needed to store, and adjust my rigid body based on that.

```c
#define COL_SHAPES_MAX 20

struct col_shape{
	enum col_shape_type type;
	union {
		struct col_cir cir;
		struct col_aabb aabb;
		struct col_poly poly;
	};
};

struct body {
	v2 p;
	...
	int shapes_count;
	struct col_shape shapes[COL_SHAPES_MAX];
};

void physics_init(struct body *bodies, int count) {
	int col_shapes_max = 0;
	for(int i = 0; i < count; ++i){
		struct body body = bodies[i];
		assert(body.shapes_count == 1);
		struct col_shape shape = body.shapes[0];
		if(shape.type == COL_TYPE_POLY) {
			struct col_poly poly = shape.poly;
			struct col_poly_arr poly_arr = poly_decomp(poly);
			if(poly_arr.len > col_shapes_max) {
				col_shapes_max = poly_arr.len;
			}
			if(col_shapes_max > COL_SHAPES_MAX) {
				log_error("col", "Oh no! %d", col_shapes_max);
				exit(1);
			}
		}
	}
	log_info("col", "max number of col shapes: %d", col_shapes_max);
}
```

The problem is that the amount of memory each element is going to use is the memory the biggest element needs.

Also each collision shape is the size of its biggest member in the union, which in our case is the polygon struct. Each polygon is an 8-vertex array plus an 8-normal array, so with 20 collision shapes per rigid body, entities were carrying **~2.7 KB** of collision shapes alone.

And as I have [previously written](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-19-the-slim-struct), memory in the [Playdate](https://play.date/) is slow!

So after we subdivided the polygons amano® that number started to go down and we realized we could get the max number of collision shapes down to 6, reducing the memory cost of each rigid body to only **816 bytes**.

## Test fewer polygons

When we started subdividing the polygons the main goal was to test the least amount of polygons as possible in each cell of our grid.

And it paid off, so for this round of optimizations I started to look around places I could skip other polygons.

Something that is obvious in hindsight is that when we are doing the grid check we already have the bounding box of the ball and the bounding box of the collision shape of the rigid body. We calculate that box to store the rigid bodies in the grid. So we could use that information to test the bounding boxes first.

![grid-check.excalidraw.svg](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-21-subdividing-polygons/grid-check.excalidraw.svg)

What I was doing was to grab all shapes that overlapped the grid cells the ball overlapped and then do the narrow collision check with each one.

But a lot of times the ball and a polygon bounding boxes wouldn't be touching so by checking them first I skipped a lot of polygon checks.

With these two changes, we managed to gain another **1ms** of frame time, getting us a little closer to 50FPS on Rev A Playdates.

We were almost done optimizing, but the biggest gain came from the next adventure, but meanwhile remember to [wishlist the game on Steam](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/).
