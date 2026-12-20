import type { ReactNode } from 'react';
import { sectionsIn, type PdpArea, type PdpSection } from '../../../lib/pdpSections';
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
      {sectionsIn(sections, area).map((section) => (
        <SectionFrame
          key={section.key}
          section={section}
          shared={shared}
          className={frameClassName}
        />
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
  const summary = sections.findIndex((section) => section.key === 'summary');
  let end = summary + 1;
  while (summary >= 0 && UNDER_PRICE.has(sections[end]?.key)) end++;
  const nested = summary >= 0 ? sections.slice(summary + 1, end) : [];

  return sections
    .filter((section) => !nested.includes(section))
    .map((section) => (
      <SectionFrame
        key={section.key}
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
    ));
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
