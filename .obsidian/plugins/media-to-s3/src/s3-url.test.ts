import assert from "node:assert/strict";
import test from "node:test";

import { signingRegion, virtualHost } from "./s3-url.ts";

test("Spaces signing region is us-east-1", () => {
	assert.equal(signingRegion("nyc3.digitaloceanspaces.com", "nyc3"), "us-east-1");
	assert.equal(signingRegion("sfo3.digitaloceanspaces.com", "sfo3"), "us-east-1");
});

test("non-Spaces region stays as configured", () => {
	assert.equal(signingRegion("s3.us-west-2.amazonaws.com", "us-west-2"), "us-west-2");
});

test("virtual host prefixes the bucket once", () => {
	assert.equal(
		virtualHost("nyc3.digitaloceanspaces.com", "amano-media"),
		"amano-media.nyc3.digitaloceanspaces.com",
	);
	assert.equal(
		virtualHost("amano-media.nyc3.digitaloceanspaces.com", "amano-media"),
		"amano-media.nyc3.digitaloceanspaces.com",
	);
});
