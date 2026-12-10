import type {
	AudioExtractSettings,
	AudioReplaceSettings,
	AudioTranscodeSettings,
	FrameSettings,
	MediaDescriptor,
	VideoCompressSettings,
	VideoResizeSettings,
	VideoSubtitlesSettings,
	VideoTranscodeSettings,
	VideoTrimSettings,
	VideoWatermarkSettings,
} from '../../../shared/media-contract';
import type {
	Action,
	AudioReplaceSettingsErrors,
	FrameSettingsErrors,
	JobState,
	VideoCompressSettingsErrors,
	VideoResizeSettingsErrors,
	VideoSubtitlesSettingsErrors,
	VideoTranscodeSettingsErrors,
	VideoTrimSettingsErrors,
	VideoWatermarkSettingsErrors,
} from '../../types/workflow';
import { AudioExtractSettingsForm } from './AudioExtractSettingsForm';
import { AudioReplaceSettingsForm } from './AudioReplaceSettingsForm';
import { FrameSettingsForm } from './FrameSettingsForm';
import { JobStatusPanel } from './JobStatusPanel';
import { VideoCompressSettingsForm } from './VideoCompressSettingsForm';
import { VideoResizeSettingsForm } from './VideoResizeSettingsForm';
import { VideoSubtitlesSettingsForm } from './VideoSubtitlesSettingsForm';
import { VideoTranscodeSettingsForm } from './VideoTranscodeSettingsForm';
import { VideoTrimSettingsForm } from './VideoTrimSettingsForm';
import { VideoWatermarkSettingsForm } from './VideoWatermarkSettingsForm';

/** Props for {@link ConfigureStageView}. */
export interface ConfigureStageViewProps {
	/** Inspected media descriptor, or `null` if none is selected yet. */
	media: MediaDescriptor | null;
	/** Selected extraction action, or `null` before Stage 2 is completed. */
	action: Action | null;
	/** Current lifecycle state of the extraction job. */
	jobState: JobState;
	/** Opaque ID correlating destination selection with extraction IPC. */
	jobId: string;
	/** Chosen output file or folder path. */
	destination: string;
	/** Indicates that the native output picker dialog is currently open. */
	choosingOutput: boolean;
	/** Current audio extraction settings. */
	audioExtractSettings: AudioExtractSettings;
	/** Current audio-only transcoding settings. */
	audioTranscodeSettings: AudioTranscodeSettings;
	/** Current audio replacement/mixing settings. */
	audioReplaceSettings: AudioReplaceSettings;
	/** Display name of the selected secondary audio file. */
	secondaryAudioName: string;
	/** Per-field validation messages for {@link audioReplaceSettings}. */
	audioReplaceErrors: AudioReplaceSettingsErrors;
	/** Current video transcoding settings. */
	videoTranscodeSettings: VideoTranscodeSettings;
	/** Per-field validation messages for {@link videoTranscodeSettings}. */
	videoTranscodeErrors: VideoTranscodeSettingsErrors;
	/** Current video trimming settings. */
	videoTrimSettings: VideoTrimSettings;
	/** Per-field validation messages for {@link videoTrimSettings}. */
	videoTrimErrors: VideoTrimSettingsErrors;
	/** Current video resize/crop settings. */
	videoResizeSettings: VideoResizeSettings;
	/** Per-field validation messages for {@link videoResizeSettings}. */
	videoResizeErrors: VideoResizeSettingsErrors;
	/** Current video compression settings. */
	videoCompressSettings: VideoCompressSettings;
	/** Per-field validation messages for {@link videoCompressSettings}. */
	videoCompressErrors: VideoCompressSettingsErrors;
	/** Current watermark overlay settings. */
	videoWatermarkSettings: VideoWatermarkSettings;
	/** Display name of the selected watermark image file. */
	watermarkImageName: string;
	/** Per-field validation messages for {@link videoWatermarkSettings}. */
	videoWatermarkErrors: VideoWatermarkSettingsErrors;
	/** Current subtitle settings. */
	videoSubtitlesSettings: VideoSubtitlesSettings;
	/** Display name of the selected subtitle file. */
	subtitleFileName: string;
	/** Per-field validation messages for {@link videoSubtitlesSettings}. */
	videoSubtitlesErrors: VideoSubtitlesSettingsErrors;
	/** Current JPG frame extraction settings. */
	frameSettings: FrameSettings;
	/** Per-field validation messages for {@link frameSettings}. */
	settingsErrors: FrameSettingsErrors;
	/** Whether any setting for the active action has a validation error. */
	hasSettingsError: boolean;
	/** Numeric progress percentage (`0`–`100`) or `null` while indeterminate. */
	progress: number | null;
	/** Generated JPG frame file paths on completion. */
	outputFiles: string[];
	/** Latest extraction or output-picker error message. */
	error: string;
	/** Ref attached to the stage heading for programmatic focus on stage changes. */
	headingRef: (element: HTMLHeadingElement | null) => void;
	/** Ref attached to active job status headings for focus management. */
	jobStateHeadingRef: (element: HTMLHeadingElement | null) => void;
	/** Updates audio extraction settings. */
	onChangeAudioExtractSettings: (next: AudioExtractSettings) => void;
	/** Updates audio-only transcoding settings. */
	onChangeAudioTranscodeSettings: (next: AudioTranscodeSettings) => void;
	/** Updates audio replacement/mixing settings. */
	onChangeAudioReplaceSettings: (next: AudioReplaceSettings) => void;
	/** Opens the native picker for a secondary audio file. */
	onSelectAudioFile: () => void | Promise<void>;
	/** Updates video transcoding settings. */
	onChangeVideoTranscodeSettings: (next: VideoTranscodeSettings) => void;
	/** Updates video trimming settings. */
	onChangeVideoTrimSettings: (next: VideoTrimSettings) => void;
	/** Updates video resize/crop settings. */
	onChangeVideoResizeSettings: (next: VideoResizeSettings) => void;
	/** Updates video compression settings. */
	onChangeVideoCompressSettings: (next: VideoCompressSettings) => void;
	/** Updates watermark overlay settings. */
	onChangeVideoWatermarkSettings: (next: VideoWatermarkSettings) => void;
	/** Opens the native picker for a watermark image. */
	onSelectImageFile: () => void | Promise<void>;
	/** Updates subtitle settings. */
	onChangeVideoSubtitlesSettings: (next: VideoSubtitlesSettings) => void;
	/** Opens the native picker for a subtitle file. */
	onSelectSubtitleFile: () => void | Promise<void>;
	/** Updates JPG frame extraction settings. */
	onChangeFrameSettings: (next: FrameSettings) => void;
	/** Opens the native output file/folder picker. */
	onChooseOutput: () => void | Promise<void>;
	/** Starts the configured extraction job. */
	onStartExtraction: () => void | Promise<void>;
	/** Prompts the user to confirm stopping a running extraction. */
	onRequestAbort: () => void;
	/** Reveals completed output in the system file manager. */
	onRevealOutput: () => void | Promise<void>;
	/** Resets job state while retaining the current media and action. */
	onResetJob: () => void;
	/** Returns to the media picker to start with another source. */
	onStartAnotherExtraction: () => void;
	/** Returns to the media picker after a failed job. */
	onChooseAnotherMedia: () => void;
	/** Navigates to a target workflow stage (used for Previous / error recovery). */
	onMoveStage: (stage: number) => void;
}

const ACTION_LABELS: Record<Action, string> = {
	audio: 'Audio extraction',
	'audio-transcode': 'Convert audio format',
	'audio-replace': 'Replace / mix audio',
	'audio-mute': 'Remove audio (Mute)',
	cover: 'Cover art extraction',
	'video-transcode': 'Convert format / transcode',
	'media-trim': 'Trim / cut clip',
	'video-resize': 'Resize / crop',
	'video-compress': 'Compress / optimize',
	'video-watermark': 'Add watermark',
	'video-subtitles': 'Burn / add subtitles',
	frames: 'Frame extraction',
};

/**
 * Third workflow view displaying the run summary, action-specific settings,
 * output destination picker, execution controls, and live job status.
 */
export function ConfigureStageView({
	media,
	action,
	jobState,
	jobId,
	destination,
	choosingOutput,
	audioExtractSettings,
	audioTranscodeSettings,
	audioReplaceSettings,
	secondaryAudioName,
	audioReplaceErrors,
	videoTranscodeSettings,
	videoTranscodeErrors,
	videoTrimSettings,
	videoTrimErrors,
	videoResizeSettings,
	videoResizeErrors,
	videoCompressSettings,
	videoCompressErrors,
	videoWatermarkSettings,
	watermarkImageName,
	videoWatermarkErrors,
	videoSubtitlesSettings,
	subtitleFileName,
	videoSubtitlesErrors,
	frameSettings,
	settingsErrors,
	hasSettingsError,
	progress,
	outputFiles,
	error,
	headingRef,
	jobStateHeadingRef,
	onChangeAudioExtractSettings,
	onChangeAudioTranscodeSettings,
	onChangeAudioReplaceSettings,
	onSelectAudioFile,
	onChangeVideoTranscodeSettings,
	onChangeVideoTrimSettings,
	onChangeVideoResizeSettings,
	onChangeVideoCompressSettings,
	onChangeVideoWatermarkSettings,
	onSelectImageFile,
	onChangeVideoSubtitlesSettings,
	onSelectSubtitleFile,
	onChangeFrameSettings,
	onChooseOutput,
	onStartExtraction,
	onRequestAbort,
	onRevealOutput,
	onResetJob,
	onStartAnotherExtraction,
	onChooseAnotherMedia,
	onMoveStage,
}: ConfigureStageViewProps) {
	return (
		<section className="stage">
			<h2 ref={headingRef} tabIndex={-1}>
				Configure and run
			</h2>
			{media && action && (
				<>
					<div className="run-summary">
						<p>
							<strong>Source:</strong> {media.name}
						</p>
						<p>
							<strong>Action:</strong> {ACTION_LABELS[action]}
						</p>
						<p>
							<strong>Output:</strong>{' '}
							<span>{destination || 'Not chosen'}</span>
						</p>
					</div>

					{action === 'audio' && jobState === 'idle' && (
						<AudioExtractSettingsForm
							settings={audioExtractSettings}
							sourceAudioCodec={media.audioCodec}
							sourceAudioBitrate={media.audioBitrate}
							onChange={onChangeAudioExtractSettings}
						/>
					)}

					{action === 'audio-transcode' && jobState === 'idle' && (
						<AudioExtractSettingsForm
							settings={audioTranscodeSettings}
							sourceAudioCodec={media.audioCodec}
							sourceAudioBitrate={media.audioBitrate}
							legend="Audio conversion settings"
							onChange={onChangeAudioTranscodeSettings}
						/>
					)}

					{action === 'audio-replace' && jobState === 'idle' && (
						<AudioReplaceSettingsForm
							settings={audioReplaceSettings}
							audioFileName={secondaryAudioName}
							hasSourceAudio={media.audioCodec != null}
							maxDuration={media.durationSeconds}
							errors={audioReplaceErrors}
							onSelectAudioFile={onSelectAudioFile}
							onChange={onChangeAudioReplaceSettings}
						/>
					)}

					{action === 'video-transcode' && jobState === 'idle' && (
						<VideoTranscodeSettingsForm
							settings={videoTranscodeSettings}
							sourceContainer={media.container}
							sourceCodec={media.videoCodec}
							sourceResolution={media.resolution}
							errors={videoTranscodeErrors}
							onChange={onChangeVideoTranscodeSettings}
						/>
					)}

					{action === 'media-trim' && jobState === 'idle' && (
						<VideoTrimSettingsForm
							settings={videoTrimSettings}
							maxDuration={media.durationSeconds}
							errors={videoTrimErrors}
							onChange={onChangeVideoTrimSettings}
						/>
					)}

					{action === 'video-resize' && jobState === 'idle' && (
						<VideoResizeSettingsForm
							settings={videoResizeSettings}
							sourceResolution={media.resolution}
							errors={videoResizeErrors}
							onChange={onChangeVideoResizeSettings}
						/>
					)}

					{action === 'video-compress' && jobState === 'idle' && (
						<VideoCompressSettingsForm
							settings={videoCompressSettings}
							durationSeconds={media.durationSeconds}
							fileSizeBytes={media.fileSizeBytes ?? null}
							errors={videoCompressErrors}
							onChange={onChangeVideoCompressSettings}
						/>
					)}

					{action === 'video-watermark' && jobState === 'idle' && (
						<VideoWatermarkSettingsForm
							settings={videoWatermarkSettings}
							imageFileName={watermarkImageName}
							errors={videoWatermarkErrors}
							onSelectImageFile={onSelectImageFile}
							onChange={onChangeVideoWatermarkSettings}
						/>
					)}

					{action === 'video-subtitles' && jobState === 'idle' && (
						<VideoSubtitlesSettingsForm
							settings={videoSubtitlesSettings}
							subtitleFileName={subtitleFileName}
							sourceContainer={media.container}
							errors={videoSubtitlesErrors}
							onSelectSubtitleFile={onSelectSubtitleFile}
							onChange={onChangeVideoSubtitlesSettings}
						/>
					)}

					{action === 'frames' && jobState === 'idle' && (
						<FrameSettingsForm
							settings={frameSettings}
							maxDuration={media.durationSeconds}
							sourceResolution={media.resolution}
							errors={settingsErrors}
							onChange={onChangeFrameSettings}
						/>
					)}

					{jobState === 'idle' ? (
						<>
							<div className="button-row">
								<button
									type="button"
									className="primary"
									onClick={() => void onChooseOutput()}
									disabled={
										choosingOutput || hasSettingsError
									}
								>
									{choosingOutput
										? 'Choosing output…'
										: `Choose output ${action === 'frames' ? 'folder' : 'file'}`}
								</button>
								<button
									type="button"
									className="start"
									onClick={() => void onStartExtraction()}
									disabled={
										!media ||
										!action ||
										!destination ||
										!jobId ||
										choosingOutput ||
										hasSettingsError
									}
								>
									Start extraction
								</button>
							</div>
						</>
					) : (
						<JobStatusPanel
							action={action}
							jobState={jobState}
							progress={progress}
							outputFiles={outputFiles}
							destination={destination}
							error={error}
							jobStateHeadingRef={jobStateHeadingRef}
							onRequestAbort={onRequestAbort}
							onRevealOutput={onRevealOutput}
							onResetJob={onResetJob}
							onStartAnotherExtraction={onStartAnotherExtraction}
							onChooseAnotherMedia={onChooseAnotherMedia}
						/>
					)}
				</>
			)}
			{error && jobState !== 'error' && (
				<div className="alert" role="alert">
					{error}
				</div>
			)}
			{jobState === 'idle' && (
				<div className="stage-nav">
					<button type="button" onClick={() => onMoveStage(1)}>
						Previous
					</button>
				</div>
			)}
		</section>
	);
}
