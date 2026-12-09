import type {
	VideoCodecOption,
	VideoContainer,
	VideoTranscodeSettings,
} from '../../../shared/media-contract';
import type { VideoTranscodeSettingsErrors } from '../../types/workflow';

/** Props for {@link VideoTranscodeSettingsForm}. */
export interface VideoTranscodeSettingsFormProps {
	/** Current video transcode parameters. */
	settings: VideoTranscodeSettings;
	/** Source container extension, or `null` if unavailable. */
	sourceContainer: string | null;
	/** Source video codec, or `null` if unavailable. */
	sourceCodec: string | null;
	/** Source resolution (`WIDTHxHEIGHT`), or `null` if unavailable. */
	sourceResolution: string | null;
	/** Per-field validation messages. */
	errors: VideoTranscodeSettingsErrors;
	/** Updates the video transcode settings object. */
	onChange: (next: VideoTranscodeSettings) => void;
}

const CODECS_BY_CONTAINER: Record<
	Exclude<VideoContainer, 'gif'>,
	Array<{ value: VideoCodecOption; label: string }>
> = {
	mp4: [
		{ value: 'libx264', label: 'H.264 (libx264)' },
		{ value: 'libx265', label: 'H.265 / HEVC (libx265)' },
	],
	mkv: [
		{ value: 'libx264', label: 'H.264 (libx264)' },
		{ value: 'libx265', label: 'H.265 / HEVC (libx265)' },
		{ value: 'libvpx-vp9', label: 'VP9 (libvpx-vp9)' },
		{ value: 'libvpx', label: 'VP8 (libvpx)' },
	],
	mov: [
		{ value: 'libx264', label: 'H.264 (libx264)' },
		{ value: 'libx265', label: 'H.265 / HEVC (libx265)' },
	],
	webm: [
		{ value: 'libvpx-vp9', label: 'VP9 (libvpx-vp9)' },
		{ value: 'libvpx', label: 'VP8 (libvpx)' },
	],
};

/**
 * Form fieldset for configuring video container, codec, resolution, and CRF/bitrate.
 */
export function VideoTranscodeSettingsForm({
	settings,
	sourceContainer,
	sourceCodec,
	sourceResolution,
	errors,
	onChange,
}: VideoTranscodeSettingsFormProps) {
	const isGif = settings.container === 'gif';
	const codecs =
		settings.container === 'gif'
			? []
			: CODECS_BY_CONTAINER[settings.container];

	return (
		<fieldset className="frame-settings">
			<legend>Transcode settings</legend>
			{(sourceContainer || sourceCodec || sourceResolution) && (
				<p className="settings-hint">
					Source:{' '}
					{[
						sourceContainer?.toUpperCase(),
						sourceCodec,
						sourceResolution,
					]
						.filter(Boolean)
						.join(' · ')}
				</p>
			)}
			<div className="settings-field">
				<label htmlFor="transcode-container">Container</label>
				<select
					id="transcode-container"
					value={settings.container}
					onChange={(event) => {
						const nextContainer = event.target
							.value as VideoContainer;
						const nextCodec =
							nextContainer === 'gif'
								? undefined
								: CODECS_BY_CONTAINER[nextContainer][0].value;
						onChange({
							...settings,
							container: nextContainer,
							videoCodec: nextCodec,
						});
					}}
				>
					<option value="mp4">MP4</option>
					<option value="webm">WebM</option>
					<option value="mkv">MKV</option>
					<option value="mov">MOV</option>
					<option value="gif">Animated GIF</option>
				</select>
			</div>
			<div className="settings-field">
				<label htmlFor="transcode-codec">Video codec</label>
				<select
					id="transcode-codec"
					value={settings.videoCodec ?? codecs[0]?.value ?? ''}
					disabled={isGif}
					onChange={(event) =>
						onChange({
							...settings,
							videoCodec: event.target.value as VideoCodecOption,
						})
					}
				>
					{isGif ? (
						<option value="">GIF</option>
					) : (
						codecs.map((codec) => (
							<option key={codec.value} value={codec.value}>
								{codec.label}
							</option>
						))
					)}
				</select>
			</div>
			<div className="settings-field">
				<label htmlFor="transcode-resolution">
					Resolution (WIDTHxHEIGHT)
				</label>
				<input
					id="transcode-resolution"
					type="text"
					placeholder={
						sourceResolution
							? `Original (${sourceResolution})`
							: 'Original'
					}
					aria-invalid={Boolean(errors.resolution)}
					aria-describedby={
						errors.resolution
							? 'transcode-resolution-error'
							: undefined
					}
					value={settings.resolution ?? ''}
					onChange={(event) =>
						onChange({
							...settings,
							resolution: event.target.value || undefined,
						})
					}
				/>
				<div className="preset-row">
					<button
						type="button"
						onClick={() =>
							onChange({ ...settings, resolution: undefined })
						}
					>
						Original
					</button>
					<button
						type="button"
						onClick={() =>
							onChange({ ...settings, resolution: '1920x1080' })
						}
					>
						1080p
					</button>
					<button
						type="button"
						onClick={() =>
							onChange({ ...settings, resolution: '1280x720' })
						}
					>
						720p
					</button>
					<button
						type="button"
						onClick={() =>
							onChange({ ...settings, resolution: '854x480' })
						}
					>
						480p
					</button>
				</div>
				{errors.resolution && (
					<span
						id="transcode-resolution-error"
						className="field-error"
						role="alert"
					>
						{errors.resolution}
					</span>
				)}
			</div>
			<div className="settings-field">
				<label htmlFor="transcode-crf">Quality (CRF 0–51)</label>
				<input
					id="transcode-crf"
					type="number"
					min="0"
					max="51"
					disabled={isGif || Boolean(settings.videoBitrate)}
					aria-invalid={Boolean(errors.crf)}
					aria-describedby={
						errors.crf ? 'transcode-crf-error' : undefined
					}
					value={settings.crf ?? 23}
					onChange={(event) =>
						onChange({
							...settings,
							crf:
								event.target.value === ''
									? undefined
									: Number(event.target.value),
						})
					}
				/>
				<input
					type="range"
					min="0"
					max="51"
					disabled={isGif || Boolean(settings.videoBitrate)}
					aria-label="Quality CRF slider"
					value={settings.crf ?? 23}
					onChange={(event) =>
						onChange({
							...settings,
							crf: Number(event.target.value),
						})
					}
				/>
				{errors.crf && (
					<span
						id="transcode-crf-error"
						className="field-error"
						role="alert"
					>
						{errors.crf}
					</span>
				)}
			</div>
			<div className="settings-field">
				<label htmlFor="transcode-bitrate">
					Target bitrate (optional)
				</label>
				<input
					id="transcode-bitrate"
					type="text"
					placeholder="e.g. 2500k"
					disabled={isGif}
					aria-invalid={Boolean(errors.videoBitrate)}
					aria-describedby={
						errors.videoBitrate
							? 'transcode-bitrate-error'
							: undefined
					}
					value={settings.videoBitrate ?? ''}
					onChange={(event) =>
						onChange({
							...settings,
							videoBitrate: event.target.value || undefined,
						})
					}
				/>
				{errors.videoBitrate && (
					<span
						id="transcode-bitrate-error"
						className="field-error"
						role="alert"
					>
						{errors.videoBitrate}
					</span>
				)}
			</div>
		</fieldset>
	);
}
