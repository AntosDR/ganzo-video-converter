import type {
	VideoCompressMode,
	VideoCompressPreset,
	VideoCompressSettings,
} from '../../../shared/media-contract';
import type { VideoCompressSettingsErrors } from '../../types/workflow';

/** Props for {@link VideoCompressSettingsForm}. */
export interface VideoCompressSettingsFormProps {
	/** Current video compression parameters. */
	settings: VideoCompressSettings;
	/** Known source duration in seconds, or `null` if unavailable. */
	durationSeconds: number | null;
	/** Known source file size in bytes, or `null` if unavailable. */
	fileSizeBytes: number | null;
	/** Per-field validation messages. */
	errors: VideoCompressSettingsErrors;
	/** Updates the video compression settings object. */
	onChange: (next: VideoCompressSettings) => void;
}

/**
 * Form fieldset for configuring video compression by quality preset or target file size,
 * showing original file size and estimated video bitrate.
 */
export function VideoCompressSettingsForm({
	settings,
	durationSeconds,
	fileSizeBytes,
	errors,
	onChange,
}: VideoCompressSettingsFormProps) {
	const hasKnownDuration = durationSeconds != null && durationSeconds > 0;
	const originalMb =
		fileSizeBytes != null ? fileSizeBytes / (1024 * 1024) : null;
	const estimatedBitrateKbps =
		settings.mode === 'targetSize' &&
		hasKnownDuration &&
		settings.targetSizeMb != null &&
		settings.targetSizeMb > 0
			? Math.max(
					100,
					Math.floor(
						(settings.targetSizeMb * 8192) / durationSeconds - 128,
					),
				)
			: null;

	return (
		<fieldset className="frame-settings">
			<legend>Compression settings</legend>
			{originalMb != null && (
				<p className="settings-hint">
					Original size: {originalMb.toFixed(1)} MB
					{estimatedBitrateKbps != null &&
						` · Estimated video bitrate: ~${estimatedBitrateKbps} kb/s`}
				</p>
			)}
			<div className="settings-field">
				<label htmlFor="compress-mode">Compression mode</label>
				<select
					id="compress-mode"
					value={settings.mode}
					onChange={(event) =>
						onChange({
							...settings,
							mode: event.target.value as VideoCompressMode,
						})
					}
				>
					<option value="preset">Quality preset</option>
					<option value="targetSize" disabled={!hasKnownDuration}>
						Target file size (MB)
					</option>
				</select>
			</div>

			{settings.mode === 'preset' ? (
				<div className="settings-field">
					<label htmlFor="compress-preset">Quality preset</label>
					<select
						id="compress-preset"
						value={settings.preset ?? 'balanced'}
						onChange={(event) =>
							onChange({
								...settings,
								preset: event.target
									.value as VideoCompressPreset,
							})
						}
					>
						<option value="high">High quality (CRF 20)</option>
						<option value="balanced">Balanced (CRF 24)</option>
						<option value="compact">Compact size (CRF 28)</option>
					</select>
				</div>
			) : (
				<div className="settings-field">
					<label htmlFor="compress-target-mb">Target size (MB)</label>
					<input
						id="compress-target-mb"
						type="number"
						min="1"
						step="0.5"
						aria-invalid={Boolean(errors.targetSizeMb)}
						aria-describedby={
							errors.targetSizeMb
								? 'compress-target-error'
								: undefined
						}
						value={settings.targetSizeMb ?? ''}
						onChange={(event) =>
							onChange({
								...settings,
								targetSizeMb:
									event.target.value === ''
										? undefined
										: Number(event.target.value),
							})
						}
					/>
					{originalMb != null &&
						settings.targetSizeMb != null &&
						settings.targetSizeMb >= originalMb && (
							<span className="field-hint">
								Target size is greater than or equal to the
								original file.
							</span>
						)}
					{errors.targetSizeMb && (
						<span
							id="compress-target-error"
							className="field-error"
							role="alert"
						>
							{errors.targetSizeMb}
						</span>
					)}
				</div>
			)}
		</fieldset>
	);
}
