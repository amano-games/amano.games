---
s3_path: devlog/making-a-pinball-game-for-the-playdate-part-19-the-slim-struct
title: 'Making a pinball game for Playdate: Part 19 the slim struct'
tags:
  - pinball
  - dotmp
  - playdate
  - code
  - performance
  - animation
  - c
excerpt: 'How our animation system works and how we made it faster.'
publish: true
date: 2026-12-10
cover:
  url: 'https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-19-the-slim-struct/fat-structs-animator.excalidraw.png'
authors:
  - name: Mario
    url: https://merveilles.town/@mario_afk
    mastodon: '@mario_afk@merveilles.town'
mastodon:
  host: merveilles.town
  username: mario_afk
  postId: '117765543931875675'
---

Welcome to this [December adventure](https://eli.li/december-adventure), where I will try to write about the process of making our latest game, [Devils on the Moon Pinball](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/), every day until the 24th of December.

If you enjoy this article, consider [wishlisting our game on Steam!](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/) I will talk more about the PC version of the game in later logs, but every wishlist helps.

---

When I started profiling the game to find what to optimize, I saw the animation system was taking around **2ms**. For comparison, rendering all the elements on the screen took **5ms** and our animation system is really simple. Something was wrong.

## How it worked

We grab all the entities in the game that have an animation component, calculate the current frame of the animation, update the sprite, and check if the animation finished this frame, so we can fire an `ANIMATION_FINISHED` event.

```c
void animation_sys_upd(struct game *game) {
	u32 timestamp_ms = game.timestamp_ms;
	struct arr_handles *handles = game_query_component(game, C_ANIMATOR);
	for (int i = 0; i < handles.len; ++i) {
		struct entity *entity = game_query_entity(game, handles.items[i]);
		struct animation *ani = &entity->animator.animation;

		if(!ani->is_stopped) {
			struct sprite *spr  = &entity->sprite;
			int frame = animation_frame_get(animation, timestamp_ms);
			spr.texture_rect.x = spr.texture_rect.w * frame;
			if(animation_is_finished(ani, timestamp_ms)){
				ani->is_stopped = true;
				game_event_do(game, ANIMATION_FINISHED, frame);
			}
		}
	}
}
```

We have around **460** entities in our game, and **140** of them have an animator, which means this loop is running **140** times.

The first thing we did _before_ to speed up our sprite rendering, was to only draw what's actually on the screen. This was really easy, since most of the sprites in our game stay in the same place during the whole game session, so we used our existing [spatial partitioning](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-05-the-spatial-partition) system to give us all the entities that are visible on the screen.

The problem with animations is that they keep running even when they're off screen. You might punch a _diablo_ while the ball is moving super fast and quickly move the camera getting it out of view.

But a lot of our game logic is based on that `ANIMATION_FINISHED` event. Once an animation starts, we have to check it every frame, even if the entity is not in view.

What we **don't** need to do, however, is update the sprite when the entity is not visible on the screen. But if you pay attention to the code, we are not doing that much, so it shouldn't make a big difference if we skip that.

_More on that hard-coded sprite sheet direction in a later post._

If we split this system into two parts, we get something like this:

```c
void animation_sys_upd(struct game *game) {
	u32 timestamp_ms = game.timestamp_ms;
	struct arr_handles *handles = game_query_component(game, C_ANIMATOR);
	for (int i = 0; i < handles.len; ++i) {
		struct entity *entity = game_query_entity(game, handles.items[i]);
		struct animation *ani = &entity->animator.animation;

		if(!ani->is_stopped) {
			if(animation_is_finished(ani, timestamp_ms)){
				ani->is_stopped = true;
				game_event_do(game, ANIMATION_FINISHED, frame);
			}
		}
	}
}

void animation_sys_upd_spr(struct game *game) {
	u32 timestamp_ms = game.timestamp_ms;
	struct arr_handles *handles = game_query_rec(game, game->camera.rect);

	for (int i = 0; i < handles.len; ++i) {
		struct entity *entity = game_query_entity(game, handles.items[i]);
		struct animation *ani = &entity->animator.animation;

		if(!ani->is_stopped) {
			struct sprite *spr  = &entity->sprite;
			int frame = animation_frame_get(animation, timestamp_ms);
			spr.texture_rect.x = spr.texture_rect.w * frame;
		}
	}
}
```

This doesn't seem like a big change, but we only have around **60** sprites visible at any given time, so now we only update the sprite for those **60** elements instead of the **140** entities with animations in the game.

But something that is not clear in this examples, is how much **unnecessary** memory we fetch on each update.

_Something you will notice quite fast when working with the Playdate is that memory is really **slow**._

## Enflacando la entidad

Back in [devlog 08, the entities and their components](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-08-the-entities-and-their-components), I talked about the structure of our entities and how they work.

It is mainly a concept known as a [fat struct](https://www.youtube.com/watch?v=wo84LFzx5nI) with all possible components inside of it and a bitflag field that records which components the entity has.

One of the things I hinted at back then, was that thanks to those architectural decisions, it would be easy to change where in memory the components are stored.

With a fat struct each entity is about **5KB** of data, while a rev A Playdate has **4KB** of data cache. This means that every time we go in a loop and iterate on an array of entities, for each entity the cache gets discarded and the CPU fetches new data.

And remember the lesson we learned in an [old post](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-04-the-image-format):
![Cache miss](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-04-the-image-format/cache-miss.jpg)
[From Game Engine Architecture by Jason Gregory](https://www.gameenginebook.com/)

Not only that, but less than half of our entities have animators, so there's a good chance the next entity in memory gets skipped altogether.
![fat-structs-animator.excalidraw.svg](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-19-the-slim-struct/fat-structs-animator.excalidraw.svg)

What we know is that our animation system needs to update **140** entities each frame no matter what, but it **doesn't** need to fetch all the data of each entity each time.

So if we move where the animation data is stored in memory, we could compress the distance between each element quite a bit.

![slim-struct-animator.excalidraw.svg](https://media.amano.games/devlog/making-a-pinball-game-for-the-playdate-part-19-the-slim-struct/slim-struct-animator.excalidraw.svg)

And for the part where we need more data, and need to do more work, we optimize using the spatial hashing and only updating the entities that are necessary.

A couple of other critical systems had the same issue: the **sensor** system that checks when the ball enters some geometry and the **physics** system which, well, handles the physics. Both of these systems only need their own data to work, and iterate every frame over a list of entities.

So now this is how our world looks:

```c
#define MAX_ENTITIES 400

struct entity {
	u32 id;
	u32 components;
	// small components
};

struct game {
	struct entity entities[MAX_ENTITIES];
	struct animator animators[MAX_ENTITIES];
	struct body bodies[MAX_ENTITIES];
	struct sensor sensors[MAX_ENTITIES];
}
```

Really similar to that [old post](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-08-the-entities-and-their-components).

With all these changes, the animation system now takes half the time it used to, around **1ms**, and the physics and sensor systems saved another **1ms** as well.

Little by little I was making progress to get 50FPS on the rev A Playdates.

Remember to [wishlist the game on Steam](https://store.steampowered.com/app/4502910/Devils_on_the_Moon_Pinball/), and see you in the [next adventure](https://amano.games/devlog/making-a-pinball-game-for-the-playdate-part-20-the-undefined-behavior).
