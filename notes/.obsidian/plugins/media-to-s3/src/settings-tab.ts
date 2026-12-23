import { Plugin, PluginSettingTab, SecretComponent, Setting } from "obsidian";

import { FRONTMATTER_KEY, Visibility } from "./constants";
import type { PluginSettings, SettingsHost } from "./settings";

type TextKey = keyof typeof FRONTMATTER_KEY & keyof PluginSettings;

type SecretKey = "accessKeyId" | "secretKeyId";

const TEXT_SETTINGS: { key: Exclude<TextKey, "visibility">; name: string; desc: string }[] = [
	{ key: "endpoint", name: "Endpoint", desc: "S3 API host" },
	{ key: "region", name: "Region", desc: "Signing region" },
	{ key: "bucket", name: "Bucket", desc: "Space or bucket" },
	{ key: "publicBaseUrl", name: "Public base URL", desc: "Link host" },
	{ key: "path", name: "Path", desc: "Object prefix" },
];

export class MediaToS3SettingTab extends PluginSettingTab {
	private readonly host: SettingsHost;

	public constructor(plugin: Plugin & SettingsHost) {
		super(plugin.app, plugin);
		this.host = plugin;
	}

	public display(): void {
		const { containerEl } = this;
		const { settings } = this.host;

		containerEl.empty();
		containerEl.createEl("h2", { text: "Media to S3" });
		containerEl.createEl("p", {
			text: `These values are the defaults for notes. Override them with ${Object.values(FRONTMATTER_KEY).join(", ")}. Keys live in Obsidian Secret Storage.`,
		});

		for (const { key, name, desc } of TEXT_SETTINGS) {
			let fullDesc = `${desc} used unless a note sets ${FRONTMATTER_KEY[key]}.`;

			if (key === "path") {
				fullDesc += " Empty uploads to the bucket root.";
			}

			this.textSetting(name, fullDesc, key);
		}

		new Setting(containerEl)
			.setName("Visibility")
			.setDesc(
				`Object ACL used unless a note sets ${FRONTMATTER_KEY.visibility}. Public is required for CDN links.`,
			)
			.addDropdown((dropdown) => {
				dropdown.addOption("", "Select…");
				dropdown.addOption(Visibility.Public, "Public");
				dropdown.addOption(Visibility.Private, "Private");
				dropdown.setValue(settings.visibility);
				dropdown.onChange(async (value) => {
					settings.visibility = value;
					await this.host.saveSettings();
				});
			});

		this.secretPicker("Access key", "accessKeyId");
		this.secretPicker("Secret key", "secretKeyId");
	}

	private textSetting(name: string, desc: string, key: Exclude<TextKey, "visibility">): void {
		const { settings } = this.host;

		new Setting(this.containerEl)
			.setName(name)
			.setDesc(desc)
			.addText((text) => {
				text.setValue(settings[key]).onChange(async (next) => {
					settings[key] = next.trim();
					await this.host.saveSettings();
				});
			});
	}

	private secretPicker(name: string, key: SecretKey): void {
		const { settings } = this.host;

		new Setting(this.containerEl)
			.setName(name)
			.setDesc("Select or create a secret. The value is not stored in the vault.")
			.addComponent((parent) => {
				return new SecretComponent(this.app, parent)
					.setValue(settings[key])
					.onChange((id) => {
						settings[key] = id;
						void this.host.saveSettings();
					});
			});
	}
}
