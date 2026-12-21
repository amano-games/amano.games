import { arrayBufferToHex, requestUrl } from "obsidian";

import {
	ACL_BY_VISIBILITY,
	AWS_ALGORITHM,
	AWS_REQUEST,
	Visibility,
	S3_SERVICE,
} from "./constants";
import { signingRegion, virtualHost } from "./s3-url";

export interface S3Credentials {
	accessKey: string;
	secretKey: string;
}

export interface ObjectTarget {
	endpoint: string;
	region: string;
	bucket: string;
	key: string;
}

const HTTP_OK = 200;
const HTTP_MULTIPLE_CHOICES = 300;

const HEADER_CONTENT_TYPE = "content-type";
const HEADER_HOST = "host";
const HEADER_ACL = "x-amz-acl";
const HEADER_PAYLOAD = "x-amz-content-sha256";
const HEADER_DATE = "x-amz-date";

const SIGNED_HEADER_NAMES = [
	HEADER_CONTENT_TYPE,
	HEADER_HOST,
	HEADER_ACL,
	HEADER_PAYLOAD,
	HEADER_DATE,
] as const;

const SIGNED_HEADERS = SIGNED_HEADER_NAMES.join(";");

const encoder = new TextEncoder();

export class S3Driver {
	// Virtual-hosted PUT. Spaces example:
	// https://amano-media.nyc3.digitaloceanspaces.com/devlog/foo.png
	// Signed as region us-east-1.
	public async putObject(
		auth: S3Credentials,
		target: ObjectTarget,
		body: ArrayBuffer,
		contentType: string,
		visibility: Visibility,
	): Promise<void> {
		const now = new Date();
		const amzDate = formatAmzDate(now);
		const dateStamp = amzDate.slice(0, 8);
		const endpointUrl = new URL(target.endpoint);
		const host = virtualHost(endpointUrl.host, target.bucket);
		const region = signingRegion(endpointUrl.host, target.region);
		const canonicalUri = `/${encodeObjectKey(target.key)}`;
		const objectUrl = `${endpointUrl.protocol}//${host}${canonicalUri}`;
		const payloadHash = await sha256Hex(body);
		const acl = ACL_BY_VISIBILITY[visibility];

		const headerValues: Record<(typeof SIGNED_HEADER_NAMES)[number], string> = {
			[HEADER_CONTENT_TYPE]: contentType,
			[HEADER_HOST]: host,
			[HEADER_ACL]: acl,
			[HEADER_PAYLOAD]: payloadHash,
			[HEADER_DATE]: amzDate,
		};

		const canonicalHeaders = SIGNED_HEADER_NAMES.map((name) => {
			return `${name}:${headerValues[name]}\n`;
		}).join("");

		const canonicalRequest = [
			"PUT",
			canonicalUri,
			"",
			canonicalHeaders,
			SIGNED_HEADERS,
			payloadHash,
		].join("\n");

		const credentialScope = `${dateStamp}/${region}/${S3_SERVICE}/${AWS_REQUEST}`;

		const stringToSign = [
			AWS_ALGORITHM,
			amzDate,
			credentialScope,
			await sha256Hex(encoder.encode(canonicalRequest)),
		].join("\n");

		const signature = arrayBufferToHex(
			await hmacSha256(
				await deriveSigningKey(auth.secretKey, dateStamp, region),
				stringToSign,
			),
		);

		const authorization = [
			`${AWS_ALGORITHM} Credential=${auth.accessKey}/${credentialScope}`,
			`SignedHeaders=${SIGNED_HEADERS}`,
			`Signature=${signature}`,
		].join(", ");

		// Send every signed header except host, which requestUrl sets itself.
		const { [HEADER_HOST]: _host, ...sentHeaders } = headerValues;

		// requestUrl skips the renderer CORS preflight that blocks fetch
		// from app://obsidian.md against Spaces.
		const response = await requestUrl({
			url: objectUrl,
			method: "PUT",
			headers: {
				...sentHeaders,
				Authorization: authorization,
			},
			body,
			throw: false,
		});

		if (response.status < HTTP_OK || response.status >= HTTP_MULTIPLE_CHOICES) {
			throw new Error(`S3 PUT ${response.status}: ${response.text.slice(0, 300)}`);
		}
	}
}

function encodeObjectKey(key: string): string {
	return key
		.split("/")
		.filter((part) => part !== "")
		.map(encodeRfc3986)
		.join("/");
}

function encodeRfc3986(value: string): string {
	return encodeURIComponent(value).replace(/[!'()*]/g, (char) => {
		return `%${char.charCodeAt(0).toString(16).toUpperCase()}`;
	});
}

function formatAmzDate(now: Date): string {
	return now.toISOString().replace(/[:-]|\.\d{3}/g, "");
}

async function deriveSigningKey(
	secret: string,
	dateStamp: string,
	region: string,
): Promise<ArrayBuffer> {
	const kDate = await hmacSha256(encoder.encode(`AWS4${secret}`), dateStamp);
	const kRegion = await hmacSha256(kDate, region);
	const kService = await hmacSha256(kRegion, S3_SERVICE);

	return hmacSha256(kService, AWS_REQUEST);
}

async function hmacSha256(key: BufferSource, data: string): Promise<ArrayBuffer> {
	const cryptoKey = await crypto.subtle.importKey(
		"raw",
		key,
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);

	return crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(data));
}

async function sha256Hex(data: BufferSource): Promise<string> {
	const hash = await crypto.subtle.digest("SHA-256", data);

	return arrayBufferToHex(hash);
}
