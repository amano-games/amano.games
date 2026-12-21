import { FRONTMATTER_KEY, Visibility } from "./constants";

export interface PluginSettings {
	endpoint: string;
	region: string;
	bucket: string;
	publicBaseUrl: string;
	path: string;
	visibility: string;
	accessKeyId: string;
	secretKeyId: string;
}

export type ReadyConfig = Omit<PluginSettings, "accessKeyId" | "secretKeyId" | "visibility"> & {
	visibility: Visibility;
};

export const DEFAULT_SETTINGS: PluginSettings = {
	endpoint: "",
	region: "",
	bucket: "",
	publicBaseUrl: "",
	path: "",
	visibility: "",
	accessKeyId: "",
	secretKeyId: "",
};

export interface SettingsHost {
	settings: PluginSettings;
	saveSettings(): Promise<void>;
}

// Settings are the note defaults. Non-empty frontmatter wins.
// Returns null when a required field is still missing.
export function resolveNoteConfig(
	settings: PluginSettings,
	frontmatter: Record<string, unknown> | undefined,
): ReadyConfig | null {
	const fields = frontmatter ?? {};
	const endpoint = pickOverride(fields[FRONTMATTER_KEY.endpoint], settings.endpoint);
	const region = pickOverride(fields[FRONTMATTER_KEY.region], settings.region);
	const bucket = pickOverride(fields[FRONTMATTER_KEY.bucket], settings.bucket);
	const publicBaseUrl = pickOverride(
		fields[FRONTMATTER_KEY.publicBaseUrl],
		settings.publicBaseUrl,
	);
	const path = pickOverride(fields[FRONTMATTER_KEY.path], settings.path);
	const visibility = pickVisibility(fields[FRONTMATTER_KEY.visibility], settings.visibility);
	let config: ReadyConfig | null = null;

	if (
		endpoint !== "" &&
		region !== "" &&
		bucket !== "" &&
		publicBaseUrl !== "" &&
		visibility !== ""
	) {
		config = { endpoint, region, bucket, publicBaseUrl, path, visibility };
	}

	return config;
}

export function parseVisibility(value: string): Visibility | "" {
	const lowered = value.trim().toLowerCase();

	return Object.values(Visibility).find((option) => option === lowered) ?? "";
}

function pickVisibility(noteValue: unknown, fallback: string): Visibility | "" {
	let chosen = parseVisibility(fallback);

	if (typeof noteValue === "string") {
		const parsed = parseVisibility(noteValue);

		if (parsed !== "") {
			chosen = parsed;
		}
	}

	return chosen;
}

function pickOverride(noteValue: unknown, fallback: string): string {
	let chosen = fallback;

	if (typeof noteValue === "string") {
		const trimmed = noteValue.trim();

		if (trimmed !== "") {
			chosen = trimmed;
		}
	}

	return chosen;
}
