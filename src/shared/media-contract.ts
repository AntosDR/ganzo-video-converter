/** Metadata extracted from an input media file for display and processing. */
export type MediaDescriptor = {
	path: string;
	name: string;
	extension: string;
	durationSeconds: number | null;
	container: string | null;
	videoCodec: string | null;
	resolution: string | null;
	audioCodec: string | null;
	audioBitrate: string | null;
	hasCover: boolean;
	fileSizeBytes?: number | null;
};

/** Supported output formats for audio extraction. */
export type AudioFormat = 'mp3' | 'aac' | 'wav' | 'flac' | 'ogg';

/** Supported bitrates for lossy audio extraction. */
export type AudioBitrate = '128k' | '192k' | '256k' | '320k';

/** Supported sample rates in Hz for audio extraction. */
export type AudioSampleRate = 44100 | 48000;

/** Parameters for extracting an audio stream to a standalone audio file. */
export type AudioExtractSettings = {
	format: AudioFormat;
	bitrate?: AudioBitrate;
	sampleRate?: AudioSampleRate;
};

/** Mode for combining a secondary audio file with a video's audio track. */
export type AudioMixMode = 'replace' | 'mix';

/** Parameters for replacing or mixing a video's audio track. */
export type AudioReplaceSettings = {
	audioPath: string;
	mode: AudioMixMode;
	offsetSeconds?: number;
};

/** Metadata for a secondary audio file chosen via the native picker. */
export type SelectedAudioFile = {
	path: string;
	name: string;
};

/** Supported output containers for video transcoding. */
export type VideoContainer = 'mp4' | 'webm' | 'mkv' | 'mov' | 'gif';

/** Supported video codecs for transcoding. */
export type VideoCodecOption = 'libx264' | 'libx265' | 'libvpx' | 'libvpx-vp9';

/** Parameters for transcoding a video to another container or codec. */
export type VideoTranscodeSettings = {
	container: VideoContainer;
	videoCodec?: VideoCodecOption;
	resolution?: string;
	crf?: number;
	videoBitrate?: string;
};

/** Parameters for trimming/cutting a time range from a video. */
export type VideoTrimSettings = {
	startSeconds?: number;
	endSeconds?: number;
	losslessCopy?: boolean;
};

/** Mode for resizing or cropping a video. */
export type VideoResizeMode = 'resize' | 'crop';

/** Standard aspect ratio presets or custom crop box. */
export type CropAspectRatio = '16:9' | '4:3' | '1:1' | '9:16' | 'custom';

/** Parameters for resizing or cropping a video. */
export type VideoResizeSettings = {
	mode: VideoResizeMode;
	width?: number;
	height?: number;
	aspectRatio?: CropAspectRatio;
	cropWidth?: number;
	cropHeight?: number;
	cropX?: number;
	cropY?: number;
};

/** Compression strategy: quality preset (CRF) or target file size in MB. */
export type VideoCompressMode = 'preset' | 'targetSize';

/** Quality preset levels for CRF-based video compression. */
export type VideoCompressPreset = 'high' | 'balanced' | 'compact';

/** Parameters for compressing or optimizing a video file. */
export type VideoCompressSettings = {
	mode: VideoCompressMode;
	preset?: VideoCompressPreset;
	targetSizeMb?: number;
};

/** Supported strategies for selecting frames from a video. */
export type FrameSamplingMode =
	| 'frameInterval'
	| 'timeInterval'
	| 'percentage'
	| 'frameRate'
	| 'frameCount';

/** Optional time range, size, and sampling parameters for JPG extraction. */
export type FrameSettings = {
	startSeconds?: number;
	durationSeconds?: number;
	size?: string;
	samplingMode?: FrameSamplingMode;
	samplingValue?: number;
};

/** Discriminated request sent to the main process to start a media job. */
export type StartExtractionRequest =
	| { jobId: string; kind: 'audio-extract'; settings: AudioExtractSettings }
	| { jobId: string; kind: 'audio-replace'; settings: AudioReplaceSettings }
	| { jobId: string; kind: 'audio-mute' }
	| { jobId: string; kind: 'cover-jpg' }
	| {
			jobId: string;
			kind: 'video-transcode';
			settings: VideoTranscodeSettings;
	  }
	| { jobId: string; kind: 'video-trim'; settings: VideoTrimSettings }
	| { jobId: string; kind: 'video-resize'; settings: VideoResizeSettings }
	| { jobId: string; kind: 'video-compress'; settings: VideoCompressSettings }
	| { jobId: string; kind: 'frames-jpg'; settings: FrameSettings };

/** Output format requested for an extraction or processing job. */
export type ExtractionKind = StartExtractionRequest['kind'];

/** Output destination request associated with a unique extraction job. */
export type ChooseOutputRequest = {
	jobId: string;
	kind: ExtractionKind;
	format?: AudioFormat;
	container?: VideoContainer;
};

/** Progress update sent from the main process for an active job. */
export type ExtractionProgress = {
	jobId: string;
	percent: number | null;
	status: 'running';
};

/** Terminal result returned after a job completes, is cancelled, or fails. */
export type ExtractionResult =
	| {
			status: 'success';
			kind: Exclude<ExtractionKind, 'frames-jpg'>;
			outputPath: string;
	  }
	| {
			status: 'success';
			kind: 'frames-jpg';
			outputPath: string;
			outputFiles: string[];
	  }
	| { status: 'cancelled'; jobId: string }
	| { status: 'error'; message: string };
