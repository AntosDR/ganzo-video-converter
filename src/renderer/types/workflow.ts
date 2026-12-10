/** Supported extraction and processing actions available in the workflow. */
export type Action =
	| 'audio'
	| 'audio-transcode'
	| 'frames'
	| 'audio-replace'
	| 'audio-mute'
	| 'cover'
	| 'video-transcode'
	| 'media-trim'
	| 'video-resize'
	| 'video-compress'
	| 'video-watermark'
	| 'video-subtitles';

/** Media stream category targeted by an action. */
export type RequiredMediaTarget =
	'none' | 'audio' | 'audio-only' | 'video' | 'cover' | 'both';

/** Roadmap capability group used for visual categorization of action cards. */
export type ActionCategory = 'audio' | 'video' | 'frames' | 'overlays';

/** Lifecycle states for an extraction job in the renderer. */
export type JobState =
	'idle' | 'running' | 'cancelling' | 'success' | 'cancelled' | 'error';

/** Field-level validation error messages for JPG frame extraction settings. */
export type FrameSettingsErrors = Partial<
	Record<
		| 'startSeconds'
		| 'durationSeconds'
		| 'size'
		| 'samplingMode'
		| 'samplingValue',
		string
	>
>;

/** Field-level validation error messages for audio replacement/mixing settings. */
export type AudioReplaceSettingsErrors = Partial<
	Record<'audioPath' | 'mode' | 'offsetSeconds', string>
>;

/** Field-level validation error messages for video transcoding settings. */
export type VideoTranscodeSettingsErrors = Partial<
	Record<'resolution' | 'crf' | 'videoBitrate', string>
>;

/** Field-level validation error messages for video trimming settings. */
export type VideoTrimSettingsErrors = Partial<
	Record<'startSeconds' | 'endSeconds', string>
>;

/** Field-level validation error messages for video resize/crop settings. */
export type VideoResizeSettingsErrors = Partial<
	Record<
		'width' | 'height' | 'cropWidth' | 'cropHeight' | 'cropX' | 'cropY',
		string
	>
>;

/** Field-level validation error messages for video compression settings. */
export type VideoCompressSettingsErrors = Partial<
	Record<'targetSizeMb', string>
>;

/** Field-level validation error messages for watermark overlay settings. */
export type VideoWatermarkSettingsErrors = Partial<
	Record<
		'imagePath' | 'text' | 'opacity' | 'scalePercent' | 'fontSize',
		string
	>
>;

/** Field-level validation error messages for subtitle settings. */
export type VideoSubtitlesSettingsErrors = Partial<
	Record<'subtitlePath' | 'mode', string>
>;

/** Descriptor for an individual dot button in {@link CarouselDots}. */
export interface CarouselDotItem {
	/** Accessible label announcing the slide index and title. */
	label: string;
	/** Disables navigation to slides whose prerequisites are not met. */
	disabled?: boolean;
}

/** Definition for an extraction action card that can be selected by the user. */
export interface AvailableActionCard {
	/** Internal action identifier passed to extraction IPC. */
	key: Action;
	/** User-facing card heading. */
	title: string;
	/** Short summary of what the action produces. */
	text: string;
	/** Whether the action targets audio, video, or both media types. */
	reqMediaTarget: RequiredMediaTarget;
	/** Roadmap capability group for contextual card styling. */
	category: ActionCategory;
}
