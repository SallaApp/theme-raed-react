import { Fragment, type ReactNode } from 'react';
import { HookSlot } from '@salla.sa/twilight-theme-engine/hooks';
import { PageBlocks } from '@salla.sa/twilight-theme-engine/home';
import {
  defaultSlotsIn,
  sectionsIn,
  type PdpArea,
  type PdpSection,
  type PdpSectionKey,
} from '../../../lib/pdpSections';
import { BlockHookSlot } from '../../common';
import { PDP_SECTION_COMPONENTS } from './index';
import type { PdpSectionProps } from './types';

type SharedProps = Omit<PdpSectionProps, 'config'>;

/**
 * One section in its frame. The frame carries the section's key for the theme's CSS
 * and tests, and — once the merchant saved it in the theme editor — its editor id,
 * so the editor's canvas can point at it like any other block.
 */
function SectionFrame({
  section,
  shared,
  className,
  afterPrice,
}: {
  section: PdpSection;
  shared: SharedProps;
  className?: string;
  afterPrice?: ReactNode;
}) {
  const Section = PDP_SECTION_COMPONENTS[section.key];
  if (!Section) return null;
  return (
    <div
      className={`pdp-section pdp-section--${section.key}${className ? ` ${className}` : ''}`}
      data-pdp-section={section.key}
      {...(section.id ? { 'data-live-block': section.id } : {})}
    >
      <Section {...shared} config={section.config} afterPrice={afterPrice} />
    </div>
  );
}

/**
 * The page's hooks, and the merchant blocks on them. They sit at fixed places: each is
 * tied to a *place* of the default order (the place `summary`, `purchase`, `reviews`
 * or `related` has by default), not to the section that happens to fill it. Hiding a
 * section leaves its place (and the hooks there) in the page, and moving one only
 * changes which section a place holds.
 */
const SLOT_HOOKS: Partial<
  Record<
    PdpSectionKey,
    { before?: (shared: SharedProps) => ReactNode; after?: (shared: SharedProps) => ReactNode }
  >
> = {
  summary: {
    before: () => <HookSlot name="product:details.start" />,
    after: () => <HookSlot name="product:details.end" />,
  },
  purchase: {
    before: () => <HookSlot name="product:single.form.start" />,
    after: ({ product, scope }) => (
      <>
        <HookSlot name="product:single.form.end" />
        {/* Twig renders this hook and its merchant blocks after the form */}
        <HookSlot name="product:single.description.end" context={{ product }} />
        <PageBlocks hook="product:single.description.end" scope={scope} />
      </>
    ),
  },
  reviews: {
    // App-block hook `product.single.before_customer_reviews`
    before: ({ scope }) => (
      <BlockHookSlot
        name="product.single.before_customer_reviews"
        wrapper="s-before-reviews"
        scope={scope}
      />
    ),
  },
  related: {
    // App-block hooks `product.single.before_product_recommendations` / `after_…`
    before: ({ scope }) => (
      <BlockHookSlot
        name="product.single.before_product_recommendations"
        wrapper="s-before-related"
        scope={scope}
      />
    ),
    after: ({ scope }) => (
      <BlockHookSlot
        name="product.single.after_product_recommendations"
        wrapper="s-after-related"
        scope={scope}
      />
    ),
  },
};

/** The hooks at one place of an area: `at` is the place's index in the area's default order. */
function SlotHooks({
  area,
  at,
  position,
  shared,
}: {
  area: PdpArea;
  at: number;
  position: 'before' | 'after';
  shared: SharedProps;
}) {
  const slot = defaultSlotsIn(area)[at];
  const hooks = slot ? SLOT_HOOKS[slot]?.[position] : undefined;
  // `contents`: the group has no box of its own, so it adds no gap to the info column.
  return hooks ? <div className="pdp-hooks contents">{hooks(shared)}</div> : null;
}

function Area({
  area,
  sections,
  shared,
  className,
  frameClassName,
}: {
  area: PdpArea;
  sections: readonly PdpSection[];
  shared: SharedProps;
  className?: string;
  frameClassName?: string;
}) {
  return (
    <div className={`pdp-area pdp-area--${area}${className ? ` ${className}` : ''}`}>
      {sectionsIn(sections, area).map((section, at) => (
        <Fragment key={section.key}>
          <SlotHooks area={area} at={at} position="before" shared={shared} />
          {!section.hidden && (
            <SectionFrame section={section} shared={shared} className={frameClassName} />
          )}
          <SlotHooks area={area} at={at} position="after" shared={shared} />
        </Fragment>
      ))}
    </div>
  );
}

/** Sections the design draws under the price when they follow the summary. */
const UNDER_PRICE = new Set(['installments', 'savings']);

function InfoSections({
  sections,
  shared,
}: {
  sections: readonly PdpSection[];
  shared: SharedProps;
}) {
  // The sections under the price: the ones that follow the summary, switched off ones skipped.
  const summary = sections.findIndex((section) => section.key === 'summary' && !section.hidden);
  const nested: PdpSection[] = [];
  for (let at = summary + 1; summary >= 0 && at < sections.length; at++) {
    const next = sections[at];
    if (next.hidden) continue;
    if (!UNDER_PRICE.has(next.key)) break;
    nested.push(next);
  }

  return (
    <>
      {sections.map((section, at) => (
        <Fragment key={section.key}>
          <SlotHooks area="info" at={at} position="before" shared={shared} />
          {!section.hidden && !nested.includes(section) && (
            <SectionFrame
              section={section}
              shared={shared}
              afterPrice={
                section.key === 'summary' && nested.length
                  ? nested.map((child) => (
                      <SectionFrame key={child.key} section={child} shared={shared} />
                    ))
                  : undefined
              }
            />
          )}
          <SlotHooks area="info" at={at} position="after" shared={shared} />
        </Fragment>
      ))}
    </>
  );
}

/**
 * The sectioned product page: the gallery and the info column side by side on
 * desktop (one column on phones), then the full-width sections below both.
 *
 * A section with nothing to show leaves its frame empty; CSS hides the frame and the
 * divider before it (`.pdp-section`, product.scss).
 */
export function ProductSectionsLayout({
  sections,
  shared,
  head,
  infoStart,
  infoEnd,
}: {
  sections: readonly PdpSection[];
  shared: SharedProps;
  /** Drawn at the top of the page's container, above the gallery and info (breadcrumb). */
  head?: ReactNode;
  /** Drawn at the top of the info column, before its sections (theme hooks). */
  infoStart?: ReactNode;
  /** Drawn at the end of the info column, after its sections. */
  infoEnd?: ReactNode;
}) {
  return (
    <>
      <div className="container">
        {head}

        <div
          className="pdp-grid flex flex-col items-start md:flex-row"
          id={`product-${shared.product.id}`}
        >
          {/* `contents`: the gallery sizes and pins itself against this row (its
              own `md:!w-2/4` and `md:sticky`), as it did with no frame around it. */}
          <Area
            area="gallery"
            sections={sections}
            shared={shared}
            className="contents"
            frameClassName="contents"
          />
          <div className="main-content pdp-area pdp-area--info md:sticky md:overflow-hidden md:top-24 w-full md:w-2/4 md:pb-16">
            {infoStart}
            <InfoSections sections={sectionsIn(sections, 'info')} shared={shared} />
            {infoEnd}
          </div>
        </div>
      </div>
      <Area area="full" sections={sections} shared={shared} />
    </>
  );
}
