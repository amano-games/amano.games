const DO_HOST_SUFFIX = "digitaloceanspaces.com";

const DO_SIGNING_REGION = "us-east-1";

// Spaces signs as us-east-1 even when the host is nyc3/sfo3.
// Example: host nyc3.digitaloceanspaces.com + setting nyc3 -> us-east-1
export function signingRegion(host: string, region: string): string {
	let chosen = region;

	if (host === DO_HOST_SUFFIX || host.endsWith(`.${DO_HOST_SUFFIX}`)) {
		chosen = DO_SIGNING_REGION;
	}

	return chosen;
}

// Virtual-hosted style: bucket.nyc3.digitaloceanspaces.com
export function virtualHost(endpointHost: string, bucket: string): string {
	let host = endpointHost;

	if (endpointHost.startsWith(`${bucket}.`) === false) {
		host = `${bucket}.${endpointHost}`;
	}

	return host;
}
