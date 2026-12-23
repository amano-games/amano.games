---
publish: false
date: 2026-12-21
title: 'Making a pinball game for Playdate: Part 21, subdividing polygons'
tags:
  - pinball
  - dotmp
  - playdate
  - code
  - performance
  - c
excerpt: Improve performance by doing some things amano.
s3_path: devlog/making-a-pinball-game-for-the-playdate-part-21-subdividing-polygons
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
---

Welcome to this [December adventure](https://eli.li/december-adventure), where I will try to write about the process of making our latest game, [Devils on the Moon Pinball](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/), every day until the 24th of December.

If you enjoy this article, consider [wishlisting our game on Steam!](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/) I will talk more about the PC version of the game in later logs, but every wishlist helps.

---

One thing I was pretty confident about was my [broad phase collision detection](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-05-the-spatial-partition), but after [measuring how much frame time](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-15-the-interactive-profiler) it was taking I realized there where some improvements I could do.

## Authoring geometry

To design the pinball table layout we use [Tiled](https://www.mapeditor.org/), as I [wrote previously](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-03-the-first-level-editor), something we had with the first tool we used, the [Code & Web Phyisics Editor](https://www.codeandweb.com/physicseditor), was that it automatically subdivided polygons on export making sure they are convex polygons.

This is important because it's way easier and faster to check collision between convex polygons than concave.

When we migrated to Tiled I used their JS API and [this library](https://github.com/schteppe/poly-decomp.js) to auto subdivide the polygons in a similar way we where used to.

But when we started working on the secret Catchadiablos Pinball game I didn't want to copy over the whole JS plugin I made for Tiled because it was supposed to be a quick and dirty setup that I would eventually migrate away from. So I figured it couldn't be too hard to do it in C.

## How to decompose a polygon

Subdividing a polygon in to convex sub-polygons is called polygon decomposition or convex partitioning, and there are a ton of algorithms with various results. As the plan was for me to implement the algorithm and mantain it I wanted something simple.

Luckily [Real-Time Collision Detection by Christer Ericson](https://realtimecollisiondetection.net/books/rtcd/) is here for the rescue, again. One algorithm the book recomends is to start triangulating by [ear cutting](https://en.wikipedia.org/wiki/Polygon_triangulation#Ear_clipping_method).

![[ear-clipping.svg]]

An ear is when one edge between to vertices is completely inside a polygon. And every simple non triangle polygon has at least two ears.

So you can **cut** the first ear, find the next one and repeat until you have a list of triangles instead of a polygon.

It get's a little more complicated if you have polygons with holes but we didn't so It didn't matter for us.

Something that I didn't have the intuition when starting the project is that testing triangles vs testing a convex polygons is not always cheaper and can even be slower so the next step is to convert that list of triangles in to convex polygons.

One way to do it is with the Hertel–Mehlhorn algorithm that once you have a list of triangles you check each triangle diagonal and if you can remove it without creating a concave polygon, you remove it.

Jp or I start adding colliders to the table, a lot of them are polygons and it would be really annoying if you had to make sure all your polygons are concave while you are designing.

We came from another tool that automatically subdivides the polygons and makes sure they are all concave. But when we started using Tiled we lost that functionality and I had to do something myself. For a while I was using a JavaScript library to subdivide the polygons but after some time I decided to do it in C. In part to simplify in part just to learn how you do that.

The easiest algorithm I found was to first do something called ear clipping where you triangulize the polygon. After that we go through all the edges we can merge together and check if the resulting polygon is concave.

This works well enough and most importantly I understand it but it does have its problems.

It tends to generate long polygons that occupy multiple cells of my grid I had a couple of options. Change The algorithm and use something more complex that would generate more balanced polygons or just subdivide by hand.

Then I red an article from Erin Cato who says that there is no better algorithm that just subdividing by hand. So We can do that but we need a good way to visualize which polygons would be good candidates to subdivide and not try to go one by one.

Ok it’s not great but it gets the job done!

After going trough the table and changing the polygons something unexpected started to happen.

## Entities and their collision

Something that I had to handle from the start is what do we do when we subdivide a polygon?

The polygon is the Collision shape of a rigid body which is a component of an entity. When we subdivide the polygon we can store it in the same rigid body therefore having an array of collision shapes per rigid body, or making a new entity and putting the new polygon there.

At first making a new entity sounded like the simplest option but it has a couple of drawbacks. We have a unique Id that comes from Tiled, so generating a new entity would mean also generating a new ID and any connection that happened based on the ID would be lost or needed to be handled, for example:

---

---

So the next option is to allow each rigid body to have an array of collision shapes instead of a single one. If you are doing manual memory management you will quickly realized the easiest thing most of the time is to have a pool of elements all which use the same amount of memory so deallocating one just means removing it from the pool and allocating one just means grabbing an available element from the pool.

The problem is that the amount of memory each element is going to use is the memory the biggest element needs.

So when we started subdividing the polygons I added a log line that would tell me how many collisions shapes was the max we needed to store and adjust my rigid body based on that.

When we subdivided by hand the polygons that number started to go down and then we looked for the polygons that had the most subdivisions.

We subdivided those and ended up having to use way less of memory per rigid body!

## Test less polygons

The main reason why we manually subdivide the polygons is to test the smallest amount of polygons as possible in each cell of our grid.

And it pay of, so I started to look around places I could skip other polygons, something that is obvious in hindsight is that when we are doing the grid check we already have the bounding box of the ball and the collision shapes on the pinball table.

And what I used to do was to collect all the shapes that overlapped the cells the ball overlapped and then do their narrow check with a ball vs polygon check.

But a lot of times the polygons are not actually colliding with the ball so we could just skip them and the only information we needed at that point was if they overlap or not, so now before doing the narrow collision check I also discard any shape that it’s bounding box is not colliding with the ball.
