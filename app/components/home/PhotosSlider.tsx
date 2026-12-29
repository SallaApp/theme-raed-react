import { memo, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { CSSProperties, RefObject } from 'react';
import { Link, Image } from '@salla.sa/twilight-theme-engine/common';
import { useTranslation } from '@salla.sa/twilight-theme-engine/i18n';
import { ArrowLeftIcon, ArrowRightIcon } from '../icons';
import { useLoopCarousel } from '../../hooks/useLoopCarousel';
import { useSlideAlt } from '../../hooks/useSlideAlt';

interface ImageSize {
  width: number;
  height: number;
}

interface PhotoItem {
  id?: string | number;
  url?: string;
  link_type?: string;
  image?: string;
}

export interface PhotosSliderProps {
  data: {
    items?: PhotoItem[];
    /** The first banner's real size by its URL, from an engine whose home loader looks it up. */
    image_sizes?: Record<string, ImageSize>;
    position?: number;
    is_repeated?: boolean;
    /** The automatic move to the next banner. On unless switched off. */
    auto_play?: boolean;
    [key: string]: unknown;
  };
}

/** Banner shapes outside this range would be a sliver or a tower, so they are cropped to it. */
const MIN_RATIO = 1.2;
const MAX_RATIO = 3.5;

const toStageRatio = (width: number, height: number) =>
  Math.max(MIN_RATIO, Math.min(MAX_RATIO, width / height));

/**
 * For a first banner of unknown size: sets the stage's shape while the page is still loading.
 * Waiting for hydration and the whole image would move everything under the banner seconds
 * later. It reads the size from the first real banner as soon as the browser has the image header, then stops; it also gives
 * up on a broken image or after a while. Its stage is the element right before it.
 * On a wide, short screen the shape sets the width too, so from 768px up the stage stays
 * hidden until the shape is known, or it would widen in plain view. Nothing is lost: the
 * browser has no picture to paint before then. A slow image doesn't keep it hidden for long.
 * On an upright phone the shape never changes the width, so narrower screens skip that.
 * No merchant data goes into it.
 */
const RATIO_SCRIPT = `(function(script){
var stage=script&&script.previousElementSibling;
var img=stage&&stage.querySelector('.s-photos-slider__slide:not([aria-hidden="true"]) img');
if(!img)return;
var start=Date.now(),failed=false;
img.addEventListener('error',function(){failed=true});
if(matchMedia('(min-width:768px)').matches)stage.style.visibility='hidden';
(function measure(){
var w=img.naturalWidth,h=img.naturalHeight,known=w&&h,waited=Date.now()-start;
if(known)stage.style.setProperty('--stage-ratio',Math.max(${MIN_RATIO},Math.min(${MAX_RATIO},w/h)));
if(known||failed||waited>2000)stage.style.visibility='';
if(!known&&!failed&&waited<8000)requestAnimationFrame(measure);
})();
})(document.currentScript)`;

const SRCSET_WIDTHS = [640, 960, 1280, 1920] as const;
const SIZES = '(min-width: 1308px) 1260px, calc(100vw - 3rem)';

/** A copy on either side of the real slides, for the loop: never read out or tabbed to. */
const COPY_PROPS = { tabIndex: -1, 'aria-hidden': true } as const;

/**
 * The same measurement for in-app navigation, where inline scripts don't run.
 */
function useBannerRatio(
  root: RefObject<HTMLElement | null>,
  firstImage: string | undefined,
  known: ImageSize | undefined
) {
  const [ratio, setRatio] = useState<number>();

  // Without a known size, the first banner's own shape sets the stage's.
  useEffect(() => {
    if (known) return;
    const img = root.current?.querySelector<HTMLImageElement>(
      '.s-photos-slider__slide:not([aria-hidden="true"]) img'
    );
    if (!img) return;
    let frame = 0;
    const measure = () => {
      if (!img.naturalWidth || !img.naturalHeight) return false;
      setRatio(toStageRatio(img.naturalWidth, img.naturalHeight));
      return true;
    };
    // The size is known well before the image has finished downloading.
    const watch = () => {
      if (!measure() && !img.complete) frame = requestAnimationFrame(watch);
    };
    watch();
    img.addEventListener('load', measure);
    return () => {
      cancelAnimationFrame(frame);
      img.removeEventListener('load', measure);
    };
  }, [root, firstImage, known]);

  return known ? toStageRatio(known.width, known.height) : ratio;
}

const subscribeNever = () => () => {};

/** True in the server render and while hydrating it, false for anything rendered later. */
function useServerMarkup() {
  return useSyncExternalStore(
    subscribeNever,
    () => false,
    () => true
  );
}

function useOffscreen(root: RefObject<HTMLElement | null>) {
  const [offscreen, setOffscreen] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) => setOffscreen(!entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, [root]);

  return offscreen;
}

function StageSlide({
  item,
  index,
  current,
  copy = false,
}: {
  item: PhotoItem;
  index: number;
  current: boolean;
  copy?: boolean;
}) {
  const slideAlt = useSlideAlt();
  return (
    <Link
      to={item.url || '#'}
      className={`s-photos-slider__slide${current ? ' is-current' : ''}`}
      {...(copy && COPY_PROPS)}
    >
      <Image
        src={item.image}
        alt={copy ? '' : slideAlt(index)}
        width={1280}
        height={753}
        sizes={SIZES}
        srcSetWidths={SRCSET_WIDTHS}
        priority={!copy && index === 0}
        draggable={false}
      />
    </Link>
  );
}

/** The enhanced slider's controls: chevrons either side of the dots, on the banner's bottom edge. */
function StageNav({
  items,
  active,
  autoPlay,
  onStep,
  onPick,
}: {
  items: PhotoItem[];
  active: number;
  autoPlay: boolean;
  onStep: (dir: 1 | -1) => void;
  onPick: (index: number) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="s-photos-stage__nav">
      <button
        type="button"
        className="s-photos-stage__arrow"
        aria-label={t('blocks.home.reviews_prev', 'Previous')}
        onClick={() => onStep(-1)}
      >
        <ArrowRightIcon aria-hidden="true" />
      </button>
      {items.map((item, index) => (
        <button
          // Positions in a static settings list, whose items may repeat or have no id.
          // react-doctor-disable-next-line react-doctor/no-array-index-as-key
          key={index}
          type="button"
          className={`s-photos-stage__dot${index === active ? ' is-active' : ''}`}
          aria-label={`${t('blocks.home.slider_page', 'Slide')} ${index + 1}`}
          aria-current={index === active ? 'true' : undefined}
          onClick={() => onPick(index)}
        >
          <span className="s-photos-stage__bar">
            {autoPlay && index === active && (
              <span className="s-photos-stage__timer" onAnimationEnd={() => onStep(1)} />
            )}
          </span>
        </button>
      ))}
      <button
        type="button"
        className="s-photos-stage__arrow"
        aria-label={t('blocks.home.reviews_next', 'Next')}
        onClick={() => onStep(1)}
      >
        <ArrowLeftIcon aria-hidden="true" />
      </button>
    </div>
  );
}

/**
 * `photos-slider` home block: one centred banner with its neighbours on both
 * sides, endless in both directions. The banner is the container's width, and
 * less on a short screen so it stays above the fold. Pressing a neighbour brings
 * it to the centre; only the centred banner follows its link. An invisible 5-second CSS
 * animation on the current dot is the timer: hovering, focusing or leaving the
 * screen pauses it, and the block moves on when it ends. It doesn't run on phones,
 * so nothing moves on its own there. Styling: `04-components/home-blocks.scss`.
 */
// Its branches are one flat list of class names and one- or many-banner switches.
// react-doctor-disable-next-line react-doctor/no-high-complexity-react-function
export const PhotosSlider = memo(function PhotosSlider({ data }: PhotosSliderProps) {
  const items = data.items || [];
  const count = items.length;
  const { trackProps, dragging, looped, active, motionAllowed, step, goTo } =
    useLoopCarousel(count);

  const root = useRef<HTMLDivElement>(null);
  const firstSize = data.image_sizes?.[items[0]?.image ?? ''];
  const ratio = useBannerRatio(root, items[0]?.image, firstSize);
  const offscreen = useOffscreen(root);
  const serverMarkup = useServerMarkup();

  if (!count) return null;

  const multiple = count > 1;
  const autoPlay = multiple && data.auto_play !== false && motionAllowed;

  const copies = (set: string, list: PhotoItem[], offset = 0) =>
    list.map((item, position) => (
      <StageSlide
        // Positions in a static settings list, whose items may repeat or have no id.
        // react-doctor-disable-next-line react-doctor/no-array-index-as-key
        key={`${set}:${position + offset}`}
        item={item}
        index={position + offset}
        current={position + offset === active}
        copy
      />
    ));

  return (
    <>
      <div
        ref={root}
        className={[
          's-photos-stage',
          !multiple && 'is-single',
          multiple && !looped && 'is-static',
          offscreen && 'is-offscreen',
        ]
          .filter(Boolean)
          .join(' ')}
        style={ratio ? ({ '--stage-ratio': ratio } as CSSProperties) : undefined}
        // RATIO_SCRIPT may have set the style before React starts.
        suppressHydrationWarning
      >
        <div className="s-photos-stage__viewport">
          <div
            className={`s-photos-stage__track hide-scroll${dragging ? ' is-dragging' : ''}`}
            {...trackProps}
          >
            {/* The server has no scroll position to give, so it pulls the last banner in
                beside the first: the same picture the looped row shows once it can scroll. */}
            {looped && copies('before', items)}
            {multiple && !looped && copies('before', items.slice(-1), count - 1)}
            {items.map((item, index) => (
              <StageSlide
                // Positions in a static settings list, whose items may repeat or have no id.
                // react-doctor-disable-next-line react-doctor/no-array-index-as-key
                key={`real:${index}`}
                item={item}
                index={index}
                current={index === active}
              />
            ))}
            {looped && copies('after', items)}
          </div>

          {multiple && (
            <StageNav items={items} active={active} autoPlay={autoPlay} onStep={step} onPick={goTo} />
          )}
        </div>
      </div>
      {/* Never rendered client-side only: React doesn't run such a script and warns. */}
      {serverMarkup && !firstSize && <script dangerouslySetInnerHTML={{ __html: RATIO_SCRIPT }} />}
    </>
  );
});
