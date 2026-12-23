import { Notice, Plugin, TFile } from "obsidian";

import { COMMAND_ID, COMMAND_NAME } from "./constants";
import { NoteService } from "./note-service";
import { S3Driver, type S3Credentials } from "./s3-driver";
import { DEFAULT_SETTINGS, type PluginSettings } from "./settings";
import { MediaToS3SettingTab } from "./settings-tab";

export default class MediaToS3Plugin extends Plugin {
	public settings: PluginSettings = { ...DEFAULT_SETTINGS };

	private notes!: NoteService;

	public async onload(): Promise<void> {
		await this.loadSettings();

		this.notes = new NoteService(
			this.app,
			() => this.settings,
			new S3Driver(),
		);

		this.addCommand({
			id: COMMAND_ID,
			name: COMMAND_NAME,
			callback: () => {
				void this.runUploadCommand();
			},
		});

		this.addSettingTab(new MediaToS3SettingTab(this));
	}

	public async saveSettings(): Promise<void> {
		await this.saveData(this.settings);
	}

	private async loadSettings(): Promise<void> {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	private readCredentials(): S3Credentials | null {
		let auth: S3Credentials | null = null;

		if (this.settings.accessKeyId !== "" && this.settings.secretKeyId !== "") {
			const accessKey = this.app.secretStorage.getSecret(this.settings.accessKeyId);
			const secretKey = this.app.secretStorage.getSecret(this.settings.secretKeyId);

			if (accessKey && secretKey) {
				auth = { accessKey, secretKey };
			}
		}

		return auth;
	}

	private async runUploadCommand(): Promise<void> {
		const file = this.app.workspace.getActiveFile();
		let message = "Open a markdown note first";

		if (file instanceof TFile && file.extension === "md") {
			const config = this.notes.resolveConfig(file);
			const auth = this.readCredentials();

			if (config !== null && auth !== null) {
				const result = await this.notes.uploadAndReplace(file, config, auth);
				message = `Uploaded ${result.uploaded}, skipped ${result.skipped}, failed ${result.failed}`;
			} else {
				message = "Set S3 fields and pick keys in Media to S3 settings";
			}
		}

		new Notice(message);
	}
}
