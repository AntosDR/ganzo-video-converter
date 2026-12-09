import type {
	SubtitleMode,
	VideoSubtitlesSettings,
} from '../../../shared/media-contract';
import type { VideoSubtitlesSettingsErrors } from '../../types/workflow';

/** Props for {@link VideoSubtitlesSettingsForm}. */
export interface VideoSubtitlesSettingsFormProps {
	/** Current subtitle integration parameters. */
	settings: VideoSubtitlesSettings;
	/** Display name of the selected subtitle file, if any. */
	subtitleFileName: string;
	/** Source container extension, used to warn against unsupported soft tracks. */
	sourceContainer: string | null;
	/** Per-field validation messages. */
	errors: VideoSubtitlesSettingsErrors;
	/** Opens the native picker for a subtitle file. */
	onSelectSubtitleFile: () => void | Promise<void>;
	/** Updates the subtitle settings object. */
	onChange: (next: VideoSubtitlesSettings) => void;
}

/**
 * Form fieldset for selecting a subtitle file (.srt, .ass, .vtt) and choosing
 * between burning subtitles into the video stream or embedding as a soft track.
 */
export function VideoSubtitlesSettingsForm({
	settings,
	subtitleFileName,
	sourceContainer,
	errors,
	onSelectSubtitleFile,
	onChange,
}: VideoSubtitlesSettingsFormProps) {
	return (
		<fieldset className="frame-settings">
			<legend>Subtitle settings</legend>
			<div className="settings-field">
				<span className="field-label">Subtitle file</span>
				<div className="button-row">
					<button
						id="subtitle-file-btn"
						type="button"
						onClick={() => void onSelectSubtitleFile()}
						aria-describedby={
							errors.subtitlePath
								? 'subtitle-file-error'
								: undefined
						}
					>
						{subtitleFileName
							? 'Change subtitle file'
							: 'Choose subtitle file'}
					</button>
					{subtitleFileName && (
						<span className="output-path">{subtitleFileName}</span>
					)}
				</div>
				{errors.subtitlePath && (
					<span
						id="subtitle-file-error"
						className="field-error"
						role="alert"
					>
						{errors.subtitlePath}
					</span>
				)}
			</div>
			<div className="settings-field">
				<label htmlFor="subtitle-mode">Integration mode</label>
				<select
					id="subtitle-mode"
					value={settings.mode}
					aria-invalid={Boolean(errors.mode)}
					aria-describedby={
						errors.mode ? 'subtitle-mode-error' : undefined
					}
					onChange={(event) =>
						onChange({
							...settings,
							mode: event.target.value as SubtitleMode,
						})
					}
				>
					<option value="burn">Burn into video (hardcoded)</option>
					<option value="soft" disabled={sourceContainer === 'webm'}>
						Embed as soft track
					</option>
				</select>
				{errors.mode && (
					<span
						id="subtitle-mode-error"
						className="field-error"
						role="alert"
					>
						{errors.mode}
					</span>
				)}
			</div>
		</fieldset>
	);
}
