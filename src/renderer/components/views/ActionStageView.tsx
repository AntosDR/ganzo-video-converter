import type { RefObject } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import type { Swiper as SwiperInstance } from 'swiper';
import type { MediaDescriptor } from '../../../shared/media-contract';
import type { Action, CarouselDotItem } from '../../types/workflow';
import {
	ACTION_CATEGORY_LABELS,
	AVAILABLE_ACTIONS,
	PLACEHOLDER_ACTIONS,
	isActionAvailable,
} from '../../utils/media-workflow';
import { CarouselDots } from '../common/CarouselDots';

/** Props for {@link ActionStageView}. */
export interface ActionStageViewProps {
	/** Whether Stage 2 (Choose extraction) is the active vertical stage. */
	isActiveStage: boolean;
	/** Zero-based index of the currently focused action card. */
	actionSlide: number;
	/** Currently inspected media descriptor used to check action availability. */
	media: MediaDescriptor | null;
	/** Ref attached to the stage heading for programmatic focus on stage changes. */
	headingRef: (element: HTMLHeadingElement | null) => void;
	/** Ref holding the horizontal action Swiper instance. */
	actionSwiperRef: RefObject<SwiperInstance | null>;
	/** Updates active action slide index when Swiper transitions. */
	onSlideChange: (index: number) => void;
	/** Selects an extraction action and immediately advances to configuration. */
	onChooseAction: (action: Action) => void;
	/** Returns to the previous workflow stage. */
	onPreviousStage: () => void;
}

/**
 * Second workflow view presenting available and upcoming media actions in a
 * horizontal carousel flanked by large side navigation arrows and animated dots.
 */
export function ActionStageView({
	isActiveStage,
	actionSlide,
	media,
	headingRef,
	actionSwiperRef,
	onSlideChange,
	onChooseAction,
	onPreviousStage,
}: ActionStageViewProps) {
	const totalSlides = AVAILABLE_ACTIONS.length + PLACEHOLDER_ACTIONS.length;
	const actionDotItems: CarouselDotItem[] = [
		...AVAILABLE_ACTIONS.map((card, index) => ({
			label: `Action ${index + 1} of ${totalSlides}: ${card.title}`,
		})),
		...PLACEHOLDER_ACTIONS.map(([title], index) => ({
			label: `Action ${index + AVAILABLE_ACTIONS.length + 1} of ${totalSlides}: ${title}`,
		})),
	];

	return (
		<section className="stage">
			<h2 ref={headingRef} tabIndex={-1}>
				Choose extraction
			</h2>
			<div className="action-carousel-shell">
				<button
					type="button"
					className="carousel-arrow carousel-arrow-prev"
					aria-label="Previous action"
					onClick={() => actionSwiperRef.current?.slidePrev()}
					disabled={actionSlide === 0}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M15 18l-6-6 6-6" />
					</svg>
				</button>
				<Swiper
					className="carousel action-carousel"
					slidesPerView={1}
					modules={[]}
					tabIndex={0}
					onSwiper={(swiper) => {
						actionSwiperRef.current = swiper;
					}}
					onSlideChange={(swiper) =>
						onSlideChange(swiper.activeIndex)
					}
					aria-label="Extraction action choices, use left and right arrow keys to change actions"
				>
					{AVAILABLE_ACTIONS.map((card, index) => {
						const available = isActionAvailable(card.key, media);
						const isNonActiveSlide =
							!isActiveStage || actionSlide !== index;
						return (
							<SwiperSlide
								key={card.key}
								aria-hidden={isNonActiveSlide}
								inert={isNonActiveSlide}
							>
								{available ? (
									<article
										className={`action-card action-card--${card.category}`}
									>
										<span className="action-category-badge">
											{
												ACTION_CATEGORY_LABELS[
													card.category
												]
											}
										</span>
										<h3>{card.title}</h3>
										<p>{card.text}</p>
										<button
											type="button"
											className="primary"
											onClick={() =>
												onChooseAction(card.key)
											}
										>
											Select
										</button>
									</article>
								) : (
									<article
										className={`action-card action-card--${card.category} unavailable-card`}
									>
										<span className="action-category-badge">
											{
												ACTION_CATEGORY_LABELS[
													card.category
												]
											}
										</span>
										<h3>{card.title}</h3>
										<p>Not available for this media.</p>
										<button type="button" disabled>
											Wrong media type!
										</button>
									</article>
								)}
							</SwiperSlide>
						);
					})}
					{PLACEHOLDER_ACTIONS.map(
						([title, reason, category], index) => {
							const slideIndex = index + AVAILABLE_ACTIONS.length;
							const isNonActiveSlide =
								!isActiveStage || actionSlide !== slideIndex;
							return (
								<SwiperSlide
									key={title}
									aria-hidden={isNonActiveSlide}
									inert={isNonActiveSlide}
								>
									<article
										className={`action-card action-card--${category} unavailable-card`}
										aria-label={`${title}, unavailable`}
									>
										<span className="action-category-badge">
											{ACTION_CATEGORY_LABELS[category]}
										</span>
										<h3>{title}</h3>
										<p>{reason}</p>
										<button type="button" disabled>
											Not available, yet!
										</button>
									</article>
								</SwiperSlide>
							);
						},
					)}
				</Swiper>
				<button
					type="button"
					className="carousel-arrow carousel-arrow-next"
					aria-label="Next action"
					onClick={() => actionSwiperRef.current?.slideNext()}
					disabled={actionSlide === totalSlides - 1}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M9 18l6-6-6-6" />
					</svg>
				</button>
			</div>
			<CarouselDots
				items={actionDotItems}
				activeIndex={actionSlide}
				label="Extraction actions"
				liveText={`Action ${actionSlide + 1} of ${totalSlides}`}
				onSelect={(index) => actionSwiperRef.current?.slideTo(index)}
			/>
			<div className="stage-nav">
				<button type="button" onClick={onPreviousStage}>
					Previous
				</button>
			</div>
		</section>
	);
}
