import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, fireEvent, cleanup, act } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { PhotosSlider } from '../../../app/components/home/PhotosSlider';

vi.mock('@salla.sa/twilight-theme-engine/i18n', () => ({
  useTranslation: () => ({ t: (_k: string, fb?: string) => fb ?? _k }),
}));

vi.mock('@salla.sa/twilight-theme-engine/hooks/useStore', () => ({
  useStore: () => ({ name: 'متجر العطور' }),
}));

vi.mock('@salla.sa/twilight-theme-engine/common', () => ({
  Link: ({
    to,
    children,
    className,
    ...rest
  }: {
    to: string;
    children?: unknown;
    className?: string;
    tabIndex?: number;
    'aria-hidden'?: boolean;
  }) => (
    <a href={to} className={className} {...rest}>
      {children as never}
    </a>
  ),
  Image: ({
    alt,
    src,
    priority,
  }: {
    alt?: string;
    src?: string;
    priority?: boolean;
  }) => <img alt={alt ?? ''} src={src ?? ''} data-priority={priority ? 'yes' : undefined} />,
}));

const items = [
  { url: '/photo1', image: 'photo1.jpg' },
  { url: '/photo2', image: 'photo2.jpg' },
  { url: '/photo3', image: 'photo3.jpg' },
];

let scrollTo: ReturnType<typeof vi.fn>;

/** Animation frames that run only when asked to. */
function stubFrames() {
  const queue = new Map<number, FrameRequestCallback>();
  let id = 0;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    queue.set(++id, callback);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (frame: number) => queue.delete(frame));
  return {
    pending: () => queue.size,
    run: () => {
      const due = [...queue.values()];
      queue.clear();
      due.forEach((callback) => callback(0));
    },
  };
}

beforeEach(() => {
  scrollTo = vi.fn();
  Element.prototype.scrollTo = scrollTo as unknown as typeof Element.prototype.scrollTo;
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) => ({ matches: false, media: query }) as MediaQueryList
  );
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const realSlides = (container: HTMLElement) =>
  container.querySelectorAll('.s-photos-slider__slide:not([aria-hidden="true"])');

/** Lays the row out: slides 100 apart, each centred by a `scrollLeft` of its index × 100. */
function layOut(container: HTMLElement) {
  const track = container.querySelector('.s-photos-stage__track') as HTMLElement;
  Object.defineProperty(track, 'clientWidth', { value: 100, configurable: true });
  Array.from(track.children).forEach((slide, index) => {
    Object.defineProperty(slide, 'offsetLeft', { value: index * 100, configurable: true });
    Object.defineProperty(slide, 'offsetWidth', { value: 100, configurable: true });
  });
  return track;
}

function scrollRowTo(track: HTMLElement, left: number) {
  track.scrollLeft = left;
  fireEvent.scroll(track);
}

describe('PhotosSlider', () => {
  it('returns null when no items', () => {
    const { container } = render(<PhotosSlider data={{ items: [] }} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders a real slide per photo, linked to its url, between two sets of copies', () => {
    const { container } = render(<PhotosSlider data={{ items }} />);
    expect(container.querySelectorAll('.s-photos-slider__slide')).toHaveLength(9);
    const real = realSlides(container);
    expect(real).toHaveLength(3);
    expect(real[0].getAttribute('href')).toBe('/photo1');
    expect(real[0].querySelector('img')?.getAttribute('src')).toBe('photo1.jpg');
    expect(real[1].querySelector('img')?.getAttribute('src')).toBe('photo2.jpg');
  });

  it('names each photo by the store and its number', () => {
    const { container } = render(<PhotosSlider data={{ items }} />);
    const alts = [...realSlides(container)].map((s) => s.querySelector('img')?.getAttribute('alt'));
    expect(alts).toEqual(['متجر العطور - Slide 1', 'متجر العطور - Slide 2', 'متجر العطور - Slide 3']);
  });

  it('keeps the copies out of the tab order and the accessibility tree', () => {
    const { container } = render(<PhotosSlider data={{ items }} />);
    const copies = container.querySelectorAll('.s-photos-slider__slide[aria-hidden="true"]');
    expect(copies).toHaveLength(6);
    copies.forEach((copy) => {
      expect(copy.getAttribute('tabindex')).toBe('-1');
      expect(copy.querySelector('img')?.getAttribute('alt')).toBe('');
    });
  });

  it('asks for the first banner eagerly, and only that one', () => {
    const { container } = render(<PhotosSlider data={{ items }} />);
    const eager = container.querySelectorAll('img[data-priority="yes"]');
    expect(eager).toHaveLength(1);
    expect(eager[0]).toBe(realSlides(container)[0].querySelector('img'));
  });

  it('server-renders the last banner beside the first, with no script needed to centre it', () => {
    const html = renderToString(<PhotosSlider data={{ items }} />);
    const page = document.createElement('div');
    page.innerHTML = html;
    expect(page.querySelector('.s-photos-stage')?.classList.contains('is-static')).toBe(true);
    const slides = page.querySelectorAll('.s-photos-slider__slide');
    expect(slides).toHaveLength(4);
    expect(slides[0].getAttribute('aria-hidden')).toBe('true');
    expect(slides[0].querySelector('img')?.getAttribute('src')).toBe('photo3.jpg');
    expect(slides[1].classList.contains('is-current')).toBe(true);
  });

  it('starts on the first real banner once it can scroll', () => {
    const { container } = render(<PhotosSlider data={{ items }} />);
    expect(container.querySelector('.s-photos-stage')?.classList.contains('is-static')).toBe(false);
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'instant' }));
  });

  it('shows one banner alone: no copies, arrows or dots', () => {
    const { container, queryByLabelText } = render(
      <PhotosSlider data={{ items: items.slice(0, 1) }} />
    );
    expect(container.querySelectorAll('.s-photos-slider__slide')).toHaveLength(1);
    expect(container.querySelector('.s-photos-stage')?.classList.contains('is-single')).toBe(true);
    expect(queryByLabelText('Next')).toBeNull();
    expect(container.querySelector('.s-photos-stage__nav')).toBeNull();
  });

  it('moves one banner along on the arrows', () => {
    const { container, getByLabelText } = render(<PhotosSlider data={{ items }} />);
    const track = layOut(container);
    scrollRowTo(track, 300);
    scrollTo.mockClear();

    fireEvent.click(getByLabelText('Next'));
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 400, behavior: 'smooth' });
  });

  it('adds up arrow clicks made while the row is still moving', () => {
    const { container, getByLabelText } = render(<PhotosSlider data={{ items }} />);
    const track = layOut(container);
    scrollRowTo(track, 300);

    fireEvent.click(getByLabelText('Previous'));
    fireEvent.click(getByLabelText('Previous'));
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 100, behavior: 'smooth' });
  });

  it('goes to the banner of the dot it was clicked on, by its middle copy', () => {
    const { container, getByLabelText } = render(<PhotosSlider data={{ items }} />);
    layOut(container);
    fireEvent.click(getByLabelText('Slide 3'));
    expect(scrollTo).toHaveBeenLastCalledWith({ left: 500, behavior: 'smooth' });
  });

  it('marks the banner and its dot as the row moves, on every copy', () => {
    const { container, getByLabelText } = render(<PhotosSlider data={{ items }} />);
    const track = layOut(container);
    expect(getByLabelText('Slide 1').getAttribute('aria-current')).toBe('true');

    scrollRowTo(track, 400);
    expect(getByLabelText('Slide 2').getAttribute('aria-current')).toBe('true');
    expect(getByLabelText('Slide 1').getAttribute('aria-current')).toBeNull();
    const current = Array.from(track.children).flatMap((slide, index) =>
      slide.classList.contains('is-current') ? [index] : []
    );
    expect(current).toEqual([1, 4, 7]);
  });

  it('jumps to the same banner in the middle copy once the row is still', () => {
    vi.useFakeTimers();
    const { container } = render(<PhotosSlider data={{ items }} />);
    const track = layOut(container);

    scrollRowTo(track, 600);
    scrollTo.mockClear();
    act(() => vi.advanceTimersByTime(100));
    expect(scrollTo).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(100));
    expect(scrollTo).toHaveBeenCalledWith({ left: 300, behavior: 'instant' });
  });

  it('does not jump when the row stops on a middle copy', () => {
    vi.useFakeTimers();
    const { container } = render(<PhotosSlider data={{ items }} />);
    const track = layOut(container);

    scrollRowTo(track, 400);
    scrollTo.mockClear();
    act(() => vi.advanceTimersByTime(300));
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('waits for the finger to lift before jumping', () => {
    vi.useFakeTimers();
    const { container } = render(<PhotosSlider data={{ items }} />);
    const track = layOut(container);

    fireEvent.touchStart(track);
    scrollRowTo(track, 800);
    scrollTo.mockClear();
    act(() => vi.advanceTimersByTime(300));
    expect(scrollTo).not.toHaveBeenCalled();

    fireEvent.touchEnd(track);
    act(() => vi.advanceTimersByTime(300));
    expect(scrollTo).toHaveBeenCalledWith({ left: 500, behavior: 'instant' });
  });

  it('waits for a mouse drag to end before jumping, and swallows its click', () => {
    vi.useFakeTimers();
    const { container } = render(<PhotosSlider data={{ items }} />);
    const track = layOut(container);

    fireEvent.pointerDown(track, { pointerType: 'mouse', button: 0, clientX: 200 });
    fireEvent.pointerMove(track, { clientX: 120 });
    expect(track.classList.contains('is-dragging')).toBe(true);
    scrollRowTo(track, 700);
    scrollTo.mockClear();
    act(() => vi.advanceTimersByTime(300));
    expect(scrollTo).not.toHaveBeenCalled();

    fireEvent.pointerUp(track, { clientX: 120 });
    expect(track.classList.contains('is-dragging')).toBe(false);
    act(() => vi.advanceTimersByTime(300));
    expect(scrollTo).toHaveBeenCalledWith({ left: 400, behavior: 'instant' });
    expect(fireEvent.click(track)).toBe(false);
  });

  it('cancels the native image drag so a mouse drag on a photo scrolls the slider', () => {
    const { container } = render(<PhotosSlider data={{ items }} />);
    const img = container.querySelector('.s-photos-slider__slide img') as HTMLElement;
    expect(fireEvent.dragStart(img)).toBe(false);
  });

  describe('pressing a banner', () => {
    /** The row on real banner 1 (child 3), with the children either side of it. */
    function onFirstBanner(container: HTMLElement) {
      const track = layOut(container);
      scrollRowTo(track, 300);
      scrollTo.mockClear();
      return track.children;
    }

    it('brings the next or previous banner to the centre instead of following its link', () => {
      const { container } = render(<PhotosSlider data={{ items }} />);
      const slides = onFirstBanner(container);

      expect(fireEvent.click(slides[4], { detail: 1 })).toBe(false);
      expect(scrollTo).toHaveBeenLastCalledWith({ left: 400, behavior: 'smooth' });

      scrollRowTo(container.querySelector('.s-photos-stage__track') as HTMLElement, 300);
      expect(fireEvent.click(slides[2], { detail: 1 })).toBe(false);
      expect(scrollTo).toHaveBeenLastCalledWith({ left: 200, behavior: 'smooth' });
    });

    it('works from the picture inside a banner', () => {
      const { container } = render(<PhotosSlider data={{ items }} />);
      const slides = onFirstBanner(container);
      expect(fireEvent.click(slides[4].querySelector('img')!, { detail: 1 })).toBe(false);
      expect(scrollTo).toHaveBeenLastCalledWith({ left: 400, behavior: 'smooth' });
    });

    it('follows the link of the centred banner', () => {
      const { container } = render(<PhotosSlider data={{ items }} />);
      const slides = onFirstBanner(container);
      expect(fireEvent.click(slides[3], { detail: 1 })).toBe(true);
      expect(scrollTo).not.toHaveBeenCalled();
    });

    it('leaves the keyboard and a click for a new tab to the link', () => {
      const { container } = render(<PhotosSlider data={{ items }} />);
      const slides = onFirstBanner(container);
      expect(fireEvent.click(slides[4], { detail: 0 })).toBe(true);
      expect(fireEvent.click(slides[4], { detail: 1, metaKey: true })).toBe(true);
      expect(fireEvent.click(slides[4], { detail: 1, ctrlKey: true })).toBe(true);
      expect(scrollTo).not.toHaveBeenCalled();
    });

    it('does nothing at the end of a drag that started on a neighbour', () => {
      const { container } = render(<PhotosSlider data={{ items }} />);
      const slides = onFirstBanner(container);
      const track = container.querySelector('.s-photos-stage__track') as HTMLElement;
      fireEvent.pointerDown(track, { pointerType: 'mouse', button: 0, clientX: 200 });
      fireEvent.pointerMove(track, { clientX: 120 });
      fireEvent.pointerUp(track, { clientX: 120 });
      scrollTo.mockClear();

      expect(fireEvent.click(slides[4], { detail: 1 })).toBe(false);
      expect(scrollTo).not.toHaveBeenCalled();
    });
  });

  describe('autoplay', () => {
    it('moves on when the current dot\'s timer ends', () => {
      const { container } = render(<PhotosSlider data={{ items }} />);
      const track = layOut(container);
      scrollRowTo(track, 300);
      scrollTo.mockClear();

      const timer = container.querySelector('.s-photos-stage__timer') as HTMLElement;
      expect(timer.closest('.s-photos-stage__dot')?.getAttribute('aria-current')).toBe('true');
      // React listens under whichever name the environment's styles suggest; jsdom's is prefixed.
      fireEvent(timer, new Event('webkitAnimationEnd', { bubbles: true }));
      expect(scrollTo).toHaveBeenLastCalledWith({ left: 400, behavior: 'smooth' });
    });

    it('has no pause button, as in the enhanced slider', () => {
      const { queryByLabelText, container } = render(<PhotosSlider data={{ items }} />);
      expect(queryByLabelText('Pause slides')).toBeNull();
      expect(container.querySelectorAll('.s-photos-stage__nav button')).toHaveLength(items.length + 2);
    });

    it('can be switched off', () => {
      const { container } = render(<PhotosSlider data={{ items, auto_play: false }} />);
      expect(container.querySelector('.s-photos-stage__timer')).toBeNull();
    });

    it('does nothing with reduced motion', () => {
      vi.spyOn(window, 'matchMedia').mockImplementation(
        (query) => ({ matches: query.includes('reduced-motion'), media: query }) as MediaQueryList
      );
      const { container, queryByLabelText } = render(<PhotosSlider data={{ items }} />);
      expect(container.querySelector('.s-photos-stage__timer')).toBeNull();
      expect(queryByLabelText('Pause slides')).toBeNull();
    });

    it('holds while the block is off screen', () => {
      let report: (entries: { isIntersecting: boolean }[]) => void = () => {};
      vi.stubGlobal(
        'IntersectionObserver',
        class {
          constructor(callback: typeof report) {
            report = callback;
          }
          observe() {}
          disconnect() {}
        }
      );
      const { container } = render(<PhotosSlider data={{ items }} />);
      const stage = container.querySelector('.s-photos-stage') as HTMLElement;
      act(() => report([{ isIntersecting: false }]));
      expect(stage.classList.contains('is-offscreen')).toBe(true);
      act(() => report([{ isIntersecting: true }]));
      expect(stage.classList.contains('is-offscreen')).toBe(false);
      vi.unstubAllGlobals();
    });
  });

  describe('banner shape', () => {
    function loaded(width: number, height: number) {
      vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
      vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(width);
      vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(height);
      const { container } = render(<PhotosSlider data={{ items }} />);
      return (container.querySelector('.s-photos-stage') as HTMLElement).style.getPropertyValue(
        '--stage-ratio'
      );
    }

    it('takes the first banner’s shape', () => {
      expect(loaded(1200, 600)).toBe('2');
    });

    it('crops a sliver or a tower to a sensible shape', () => {
      expect(loaded(2000, 100)).toBe('3.5');
      cleanup();
      expect(loaded(300, 900)).toBe('1.2');
    });

    it('leaves the default until the banner has loaded', () => {
      expect(loaded(0, 0)).toBe('');
    });
  });

  describe('with the first banner’s size from the server', () => {
    const sizes = (width: number, height: number) => ({ [items[0].image]: { width, height } });
    const html = (width: number, height: number) =>
      renderToString(<PhotosSlider data={{ items, image_sizes: sizes(width, height) }} />);

    it('has the shape in the HTML, with no script to measure it', () => {
      expect(html(1200, 600)).toContain('--stage-ratio:2"');
      expect(html(1200, 600)).not.toContain('<script');
    });

    it('crops a sliver or a tower as it does a measured one', () => {
      expect(html(2000, 100)).toContain('--stage-ratio:3.5');
      expect(html(300, 900)).toContain('--stage-ratio:1.2');
    });

    it('keeps it in the browser, where the resized copy may round differently', () => {
      vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
      vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(1201);
      vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(600);
      const data = { items, image_sizes: sizes(1200, 600) };
      const { container } = render(<PhotosSlider data={data} />);
      const stage = container.querySelector('.s-photos-stage') as HTMLElement;
      expect(stage.style.getPropertyValue('--stage-ratio')).toBe('2');
    });
  });

  it('takes the shape as soon as the size is known, before the banner has finished loading', () => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(false);
    const width = vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(0);
    vi.spyOn(HTMLImageElement.prototype, 'naturalHeight', 'get').mockReturnValue(600);
    const frames = stubFrames();
    const { container } = render(<PhotosSlider data={{ items }} />);
    const stage = container.querySelector('.s-photos-stage') as HTMLElement;
    expect(stage.style.getPropertyValue('--stage-ratio')).toBe('');

    width.mockReturnValue(1200);
    act(() => frames.run());
    expect(stage.style.getPropertyValue('--stage-ratio')).toBe('2');
  });

  it('stops watching for the size when it unmounts', () => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(false);
    const frames = stubFrames();
    const { unmount } = render(<PhotosSlider data={{ items }} />);
    expect(frames.pending()).toBe(1);
    unmount();
    expect(frames.pending()).toBe(0);
  });

  it('leaves no script behind when rendered in the browser, where it would not run', () => {
    const { container } = render(<PhotosSlider data={{ items }} />);
    expect(container.querySelector('script')).toBeNull();
  });

  it('keeps the ratio the script set through hydration and re-renders', async () => {
    const host = document.createElement('div');
    host.innerHTML = renderToString(<PhotosSlider data={{ items }} />);
    document.body.appendChild(host);
    const stage = host.querySelector('.s-photos-stage') as HTMLElement;
    stage.style.setProperty('--stage-ratio', '2.4');
    const errors = vi.spyOn(console, 'error');
    const onRecoverableError = vi.fn();

    let root!: ReturnType<typeof hydrateRoot>;
    await act(async () => {
      root = hydrateRoot(host, <PhotosSlider data={{ items }} />, { onRecoverableError });
    });
    act(() => root.render(<PhotosSlider data={{ items, auto_play: false }} />));

    expect(host.querySelector('.s-photos-stage')).toBe(stage);
    expect(stage.style.getPropertyValue('--stage-ratio')).toBe('2.4');
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(errors).not.toHaveBeenCalled();
    act(() => root.unmount());
    host.remove();
  });

  describe('the script in the server HTML', () => {
    /** The server's markup, with its script run by hand: `innerHTML` doesn't run one. */
    function serve() {
      const host = document.createElement('div');
      host.innerHTML = renderToString(<PhotosSlider data={{ items }} />);
      const script = host.querySelector('script') as HTMLScriptElement;
      const stage = host.querySelector('.s-photos-stage') as HTMLElement;
      const img = realSlides(host)[0].querySelector('img') as HTMLImageElement;
      const size = { width: 0, height: 0 };
      Object.defineProperty(img, 'naturalWidth', { get: () => size.width });
      Object.defineProperty(img, 'naturalHeight', { get: () => size.height });
      const frames = stubFrames();
      const run = () =>
        new Function('document', script.textContent!)({ currentScript: script });
      const ratio = () => stage.style.getPropertyValue('--stage-ratio');
      return { script, stage, img, size, frames, run, ratio };
    }

    const onWideScreen = () =>
      vi.spyOn(window, 'matchMedia').mockImplementation(
        (query) => ({ matches: query === '(min-width:768px)', media: query }) as MediaQueryList
      );

    it('sits right after the stage and carries no merchant data', () => {
      const { script, stage } = serve();
      expect(script.previousElementSibling).toBe(stage);
      expect(script.textContent).not.toContain('photo1');
    });

    it('sets the shape once the size is known, then stops', () => {
      const { size, frames, run, ratio } = serve();
      run();
      expect(ratio()).toBe('');
      expect(frames.pending()).toBe(1);

      Object.assign(size, { width: 1200, height: 600 });
      frames.run();
      expect(ratio()).toBe('2');
      expect(frames.pending()).toBe(0);
    });

    it.each([
      [2000, 100, '3.5'],
      [300, 900, '1.2'],
    ])('crops a %sx%s banner to a sensible shape', (width, height, expected) => {
      const { size, run, ratio } = serve();
      Object.assign(size, { width, height });
      run();
      expect(ratio()).toBe(expected);
    });

    it('hides the stage on a wide screen until the shape is known, so it never widens in view', () => {
      onWideScreen();
      const { stage, size, frames, run } = serve();
      run();
      expect(stage.style.visibility).toBe('hidden');

      Object.assign(size, { width: 1200, height: 600 });
      frames.run();
      expect(stage.style.visibility).toBe('');
    });

    it('never hides the stage on a phone, where the shape does not change its width', () => {
      const { stage, size, frames, run, ratio } = serve();
      run();
      expect(stage.style.visibility).toBe('');

      Object.assign(size, { width: 1200, height: 600 });
      frames.run();
      expect(ratio()).toBe('2');
      expect(stage.style.visibility).toBe('');
    });

    it('shows the stage after two seconds of a slow image, and still takes its shape', () => {
      onWideScreen();
      const now = vi.spyOn(Date, 'now').mockReturnValue(0);
      const { stage, size, frames, run, ratio } = serve();
      run();
      now.mockReturnValue(2001);
      frames.run();
      expect(stage.style.visibility).toBe('');

      Object.assign(size, { width: 1200, height: 600 });
      frames.run();
      expect(ratio()).toBe('2');
    });

    it('stops on a broken image', () => {
      onWideScreen();
      const { stage, img, frames, run, ratio } = serve();
      run();
      fireEvent.error(img);
      frames.run();
      expect(frames.pending()).toBe(0);
      expect(ratio()).toBe('');
      expect(stage.style.visibility).toBe('');
    });

    it('gives up after a few seconds', () => {
      const now = vi.spyOn(Date, 'now').mockReturnValue(0);
      const { frames, run } = serve();
      run();
      now.mockReturnValue(8001);
      frames.run();
      expect(frames.pending()).toBe(0);
    });
  });
});

