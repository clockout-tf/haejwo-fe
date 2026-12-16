import { type CSSProperties, Fragment, type ReactNode } from 'react';
import type { BoundBlock, BoundDocument, PrintLayout, Style } from '@/shared/api/generated/types';
import { LockedValueNotices } from './LockedValue';

type PrintRegion = NonNullable<PrintLayout['rows']>[number]['regions'][number];
type PrintStackRegion = NonNullable<PrintRegion['stack_regions']>[number];
type RegionStyle = Omit<PrintRegion, 'block_ids' | 'stack_regions' | 'width_pct'>;
type RenderedStackRegion = Omit<PrintStackRegion, 'block_ids'> & {
  blocks: BoundBlock[];
};
type RenderedPrintRegion = Omit<PrintRegion, 'block_ids' | 'stack_regions'> & {
  blocks: BoundBlock[];
  stack_regions?: RenderedStackRegion[];
};
type LeftRuleRegion = RegionStyle & {
  left_rule_color: string;
  left_rule_width_pt: number;
};
type BoundedLeftRuleRegion = LeftRuleRegion & { left_rule_height_pt: number };
type PrintRow = NonNullable<PrintLayout['rows']>[number];

type Props = {
  page: BoundDocument['page'];
  title?: string;
  layout: PrintLayout;
  blocks: BoundBlock[];
  displayProfile?: 'weekly-investment-review';
  resolveBlockSpaceAfter?: (block: BoundBlock) => number | undefined;
  renderBlock: (block: BoundBlock, isDocumentTitle?: boolean) => ReactNode;
};

function hasLeftRule(region: RegionStyle): region is LeftRuleRegion {
  return (
    region.left_rule_color !== undefined &&
    region.left_rule_width_pt !== undefined &&
    region.left_rule_width_pt > 0
  );
}

function hasBoundedLeftRule(region: RegionStyle): region is BoundedLeftRuleRegion {
  return hasLeftRule(region) && region.left_rule_height_pt !== undefined;
}

function mastheadStyle(style: Style | undefined, alignment: 'left' | 'center' | 'right') {
  return {
    textAlign: style?.text_align ?? alignment,
    verticalAlign: style?.vertical_align,
    fontSize: style?.font_size_pt === undefined ? undefined : `${style.font_size_pt}pt`,
    lineHeight: style?.line_height,
    padding: style?.padding_pt === undefined ? undefined : `${style.padding_pt}pt`,
    marginBlockEnd: style?.space_after_pt === undefined ? undefined : `${style.space_after_pt}pt`,
    color: style?.foreground,
    backgroundColor: style?.background,
    fontWeight: style?.bold === undefined ? undefined : style.bold ? 'bold' : 'normal',
    fontStyle: style?.italic === undefined ? undefined : style.italic ? 'italic' : 'normal',
    width: style?.column_width_pct === undefined ? undefined : `${style.column_width_pct}%`,
    minHeight: style?.min_row_height_pt === undefined ? undefined : `${style.min_row_height_pt}pt`,
    borderBlockEndColor: style?.border_color,
    borderBlockEndWidth:
      style?.border_width_pt === undefined ? undefined : `${style.border_width_pt}pt`,
    borderBlockEndStyle: style?.border_style,
  } satisfies CSSProperties;
}

function printRegionStyle(region: RegionStyle): CSSProperties {
  const hasBorder =
    region.border_color !== undefined &&
    region.border_width_pt !== undefined &&
    region.border_width_pt > 0 &&
    region.border_style !== 'none';
  const leftRule = hasLeftRule(region);
  const boundedLeftRule = leftRule && region.left_rule_height_pt !== undefined;
  const fullHeightLeftRule = leftRule && !boundedLeftRule;
  const declaredInlinePadding = region.padding_x_pt ?? region.padding_pt ?? 0;
  return {
    backgroundColor: region.background,
    borderColor: hasBorder ? region.border_color : undefined,
    borderStyle: hasBorder ? (region.border_style ?? 'solid') : undefined,
    borderWidth: hasBorder ? `${region.border_width_pt}pt` : undefined,
    borderRadius:
      region.corner_radius_pt === undefined ? undefined : `${region.corner_radius_pt}pt`,
    borderInlineStartColor: leftRule && !boundedLeftRule ? region.left_rule_color : undefined,
    borderInlineStartStyle: leftRule && !boundedLeftRule ? 'solid' : undefined,
    borderInlineStartWidth:
      leftRule && !boundedLeftRule ? `${region.left_rule_width_pt}pt` : undefined,
    paddingInlineStart: fullHeightLeftRule
      ? `max(0pt, calc(${declaredInlinePadding}pt - ${region.left_rule_width_pt}pt))`
      : undefined,
    '--flow-region-padding': region.padding_pt === undefined ? undefined : `${region.padding_pt}pt`,
    '--flow-region-padding-inline':
      region.padding_x_pt === undefined ? undefined : `${region.padding_x_pt}pt`,
    '--flow-region-min-height':
      region.min_height_pt === undefined ? undefined : `${region.min_height_pt}pt`,
    marginBlockEnd:
      region.flow === 'inline' && region.inline_space_after_pt !== undefined
        ? `${region.inline_space_after_pt}pt`
        : undefined,
  } as CSSProperties;
}

function leftRuleClipStyle(region: BoundedLeftRuleRegion): CSSProperties {
  return { inlineSize: `${region.left_rule_width_pt}pt` };
}

function leftRuleDecorationStyle(region: BoundedLeftRuleRegion): CSSProperties {
  return {
    insetInlineStart: 0,
    insetBlockStart: `${region.left_rule_top_pt ?? 0}pt`,
    inlineSize: '100%',
    blockSize: `${region.left_rule_height_pt}pt`,
    backgroundColor: region.left_rule_color,
  };
}

export function ReportPrintLayout({
  page,
  title,
  layout,
  blocks,
  displayProfile,
  resolveBlockSpaceAfter,
  renderBlock,
}: Props) {
  const byId = new Map(blocks.map((block) => [block.id, block]));
  const placed = new Set<string>();
  const headerRightBlockIds = new Set(layout.header_right_block_ids ?? []);
  const footerBlockIds = new Set(layout.footer_block_ids ?? []);
  const footerBlocks = [...footerBlockIds].flatMap((id) => {
    const block = byId.get(id);
    if (!block || (block.kind !== 'fixed' && block.kind !== 'field')) return [];
    placed.add(id);
    return [block];
  });
  const placeBlocks = (blockIds: string[]) =>
    blockIds.flatMap((id) => {
      const block = byId.get(id);
      if (!block || placed.has(id) || footerBlockIds.has(id)) return [];
      placed.add(id);
      return [block];
    });
  const renderRegion = ({
    block_ids,
    stack_regions,
    ...region
  }: PrintRegion): RenderedPrintRegion => {
    if (!stack_regions) return { ...region, blocks: placeBlocks(block_ids) };
    const renderedStackRegions = stack_regions
      .map(({ block_ids: childBlockIds, ...childRegion }) => ({
        ...childRegion,
        blocks: placeBlocks(childBlockIds),
      }))
      .filter((childRegion) => childRegion.blocks.length > 0);
    return { ...region, blocks: [], stack_regions: renderedStackRegions };
  };
  const rowModels = (layout.rows ?? []).map((row: PrintRow) => ({
    key: JSON.stringify(row),
    gap: row.gap_pt,
    pageBreakBefore: row.page_break_before,
    spaceBefore: row.space_before_pt,
    headerLeftText: row.header_left_text,
    headerRightText: row.header_right_text,
    ruleBefore: row.rule_before,
    connector: row.connector,
    expectedRegionCount: row.regions.length,
    regions: row.regions
      .map(renderRegion)
      .filter((region) =>
        region.stack_regions ? region.stack_regions.length > 0 : region.blocks.length > 0,
      ),
  }));
  const continuationHosts = new Map(
    Object.entries(layout.tables ?? {}).flatMap(([blockId, table]) =>
      table.continuation_of ? [[blockId, table.continuation_of] as const] : [],
    ),
  );
  const visibleRegionBlocks = (region: RenderedPrintRegion) =>
    region.stack_regions?.length
      ? region.stack_regions.flatMap(({ blocks }) => blocks)
      : region.blocks;
  const rowBlockIds = rowModels.map((row) =>
    row.regions.flatMap((region) => visibleRegionBlocks(region).map(({ id }) => id)),
  );
  const rows = rowModels.map((row, index) => {
    const currentBlockIds = rowBlockIds[index];
    const previousBlockIds = rowBlockIds[index - 1] ?? [];
    const nextBlockIds = rowBlockIds[index + 1] ?? [];
    const continuationBefore = currentBlockIds.some((blockId) => {
      const hostId = continuationHosts.get(blockId);
      return hostId !== undefined && previousBlockIds.includes(hostId);
    });
    const continuationAfter = nextBlockIds.some((blockId) => {
      const hostId = continuationHosts.get(blockId);
      return hostId !== undefined && currentBlockIds.includes(hostId);
    });
    return { ...row, continuationBefore, continuationAfter };
  });
  const titleBlockId = layout.title_block_id;
  const titleBlock = titleBlockId === undefined ? undefined : byId.get(titleBlockId);
  const hasSectionRule = layout.show_section_rule !== false;
  const firstBackgroundRowIndex = rows.findIndex((row) =>
    row.regions.some(
      (region) =>
        region.background !== undefined ||
        region.stack_regions?.some((stackRegion) => stackRegion.background !== undefined),
    ),
  );
  const titleBlockRowIndex = rows.findIndex((row) =>
    row.regions.some((region) => visibleRegionBlocks(region).some(({ id }) => id === titleBlockId)),
  );
  const titleBlockInRows = titleBlock !== undefined && titleBlockRowIndex >= 0;
  const titleBlockIsPreBody =
    titleBlock !== undefined && !titleBlockInRows && !placed.has(titleBlock.id);
  const hasSourceTitleBlock = titleBlockInRows || titleBlockIsPreBody;
  if (titleBlockIsPreBody && titleBlock) placed.add(titleBlock.id);
  const sectionRuleBeforeRowCandidate =
    hasSectionRule && firstBackgroundRowIndex >= 0
      ? firstBackgroundRowIndex
      : hasSectionRule && titleBlockRowIndex < 0
        ? 0
        : -1;
  const sectionRuleBeforeRowIndex =
    sectionRuleBeforeRowCandidate >= 0 && rows[sectionRuleBeforeRowCandidate]?.ruleBefore
      ? -1
      : sectionRuleBeforeRowCandidate;
  const sectionRuleAfterRowIndex =
    hasSectionRule &&
    firstBackgroundRowIndex < 0 &&
    titleBlockRowIndex >= 0 &&
    !rows[titleBlockRowIndex + 1]?.ruleBefore
      ? titleBlockRowIndex
      : -1;
  const sectionRuleAtContentStart =
    hasSectionRule && firstBackgroundRowIndex < 0 && titleBlockRowIndex < 0 && rows.length === 0;
  const theme = layout.theme;
  const dimensions = layout.page;
  const style = {
    '--flow-paper-width': `${dimensions?.width_pt ?? (page.orientation === 'landscape' ? 842 : 595)}pt`,
    '--flow-paper-height': `${dimensions?.height_pt ?? (page.orientation === 'landscape' ? 595 : 842)}pt`,
    '--flow-paper-top': `${dimensions?.margin_top_pt ?? page.margin_pt}pt`,
    '--flow-paper-right': `${dimensions?.margin_right_pt ?? page.margin_pt}pt`,
    '--flow-paper-bottom': `${dimensions?.margin_bottom_pt ?? page.margin_pt}pt`,
    '--flow-paper-left': `${dimensions?.margin_left_pt ?? page.margin_pt}pt`,
    '--flow-paper-accent': theme?.accent,
    '--flow-paper-ink': theme?.foreground,
    '--flow-paper-muted': theme?.muted,
    '--flow-paper-heading': theme?.title_size_pt ? `${theme.title_size_pt}pt` : undefined,
    '--flow-paper-rule':
      theme?.accent_band_height_pt === undefined ? undefined : `${theme.accent_band_height_pt}pt`,
    fontSize: theme?.default_font_size_pt ? `${theme.default_font_size_pt}pt` : undefined,
    lineHeight: theme?.body_line_height,
  } as CSSProperties;
  const header = layout.header_text ?? (hasSourceTitleBlock ? undefined : page.header);
  const footer = layout.footer_text ?? page.footer;
  const headerStyle = mastheadStyle(layout.header_style, layout.header_align ?? 'left');
  const brandSeparator = header?.indexOf('   ') ?? -1;
  const splitBrand =
    layout.header_brand_style !== undefined &&
    layout.header_text !== undefined &&
    !layout.header_right_text &&
    brandSeparator >= 0;
  const headerContent = splitBrand ? (
    <>
      <span
        style={mastheadStyle(
          {
            font_size_pt: 11,
            foreground: theme?.accent ?? '#164C49',
            bold: true,
            ...layout.header_brand_style,
          },
          'left',
        )}
      >
        {header?.slice(0, brandSeparator)}
      </span>
      <span
        style={{
          marginInlineStart: '6pt',
          fontSize: '8pt',
          color: theme?.muted ?? '#647675',
          fontWeight: 'normal',
        }}
      >
        {header?.slice(brandSeparator + 3)}
      </span>
    </>
  ) : (
    header
  );
  const headerRightStyle = mastheadStyle(
    {
      font_size_pt: 8,
      foreground: theme?.muted ?? '#576867',
      bold: false,
      ...layout.header_right_style,
    },
    'right',
  );
  const rowHeaderLeftStyle = mastheadStyle(
    {
      font_size_pt: 8,
      foreground: theme?.muted ?? '#576867',
      bold: false,
      ...layout.header_right_style,
      text_align: 'left',
    },
    'left',
  );
  const { borderBlockEndColor, borderBlockEndWidth, borderBlockEndStyle, ...footerTextStyle } =
    mastheadStyle(layout.footer_style, 'left');
  const footerStyle: CSSProperties = {
    ...footerTextStyle,
    textAlign: 'left',
    borderBlockStartColor: borderBlockEndColor,
    borderBlockStartWidth: borderBlockEndWidth === '0pt' ? undefined : borderBlockEndWidth,
    borderBlockStartStyle: borderBlockEndStyle === 'none' ? undefined : borderBlockEndStyle,
  };
  const showHeader = Boolean(header || layout.header_right_text);
  const showFooter = Boolean(footer || footerBlocks.length > 0);
  const explicitHeaderGap = showHeader && layout.header_style?.space_after_pt !== undefined;
  const contentFollowsHeader =
    explicitHeaderGap &&
    !layout.kicker &&
    !(titleBlockIsPreBody && titleBlock) &&
    !(layout.header_text && (title || page.header) && !hasSourceTitleBlock);
  const renderRegionBlocks = (region: Pick<RenderedPrintRegion, 'blocks' | 'flow'>) =>
    region.blocks.map((block, blockIndex) => (
      <Fragment key={block.id}>
        {region.flow === 'inline' && blockIndex > 0 ? ' ' : null}
        {renderBlock(block, titleBlockInRows && block.id === titleBlockId)}
      </Fragment>
    ));

  return (
    <article
      className="flow-document flow-report-paper"
      style={style}
      aria-label="보고서 문서"
      data-display-profile={displayProfile}
    >
      {showHeader && (
        <header
          className="flow-paper-header"
          data-has-right={layout.header_right_text ? 'true' : undefined}
          style={headerStyle}
        >
          {layout.header_right_text ? (
            <>
              <span className="flow-paper-header-left" style={{ textAlign: headerStyle.textAlign }}>
                {header}
              </span>
              <span className="flow-paper-header-right" style={headerRightStyle}>
                {layout.header_right_text}
              </span>
            </>
          ) : (
            headerContent
          )}
        </header>
      )}
      {layout.kicker && (
        <p
          className="flow-paper-kicker"
          style={explicitHeaderGap ? { marginBlockStart: 0 } : undefined}
        >
          {layout.kicker}
        </p>
      )}
      {titleBlockIsPreBody && titleBlock && renderBlock(titleBlock, true)}
      {layout.header_text && (title || page.header) && !hasSourceTitleBlock && (
        <h2 className="flow-paper-title" style={{ textAlign: headerStyle.textAlign }}>
          {title || page.header}
        </h2>
      )}
      <LockedValueNotices>
        <div className="flow-paper-content">
          {sectionRuleAtContentStart && (
            <hr
              className="flow-section-rule"
              style={contentFollowsHeader ? { marginBlockStart: 0 } : undefined}
            />
          )}
          {rows.map(
            (
              {
                gap,
                pageBreakBefore,
                spaceBefore,
                headerLeftText,
                headerRightText,
                ruleBefore,
                connector,
                expectedRegionCount,
                regions,
                continuationBefore,
                continuationAfter,
                key,
              },
              rowIndex,
            ) => {
              if (!regions.length && !headerLeftText && !headerRightText) return null;
              const completeRegions = regions.length === expectedRegionCount;
              const previousRow = rows[rowIndex - 1];
              const nextVisibleRow = rows
                .slice(rowIndex + 1)
                .find((row) => row.regions.length > 0 || row.headerLeftText || row.headerRightText);
              const explicitBlockSpacing =
                regions.length > 0 &&
                regions
                  .flatMap((region) =>
                    region.stack_regions?.length ? region.stack_regions : [region],
                  )
                  .every(({ blocks }) => {
                    const last = blocks.at(-1);
                    return (
                      last !== undefined &&
                      (resolveBlockSpaceAfter?.(last) ??
                        layout.block_styles?.[last.id]?.space_after_pt ??
                        last.style.space_after_pt) !== undefined
                    );
                  });
              const hasInlineSpaceAfter = regions.some(
                ({ flow, inline_space_after_pt }) =>
                  flow === 'inline' && inline_space_after_pt !== undefined,
              );
              const centerSingleRegion =
                connector?.direction === 'from_above' && regions.length === 1;
              const connectorDirection =
                connector &&
                connector.width_pt > 0 &&
                completeRegions &&
                ((connector.direction === 'horizontal' && regions.length > 1) ||
                  (connector.direction === 'from_above' &&
                    centerSingleRegion &&
                    (spaceBefore ?? 0) > 0 &&
                    !pageBreakBefore &&
                    previousRow &&
                    previousRow.regions.length > 0 &&
                    previousRow.regions.length === previousRow.expectedRegionCount))
                  ? connector.direction
                  : undefined;
              const rowStyle = {
                '--flow-region-tracks': centerSingleRegion
                  ? `minmax(0, ${regions[0].width_pct}%)`
                  : regions.map(({ width_pct }) => `minmax(0, ${width_pct}fr)`).join(' '),
                '--flow-region-gap': gap === undefined ? undefined : `${gap}pt`,
                '--flow-connector-color': connectorDirection ? connector?.color : undefined,
                '--flow-connector-width': connectorDirection
                  ? `${connector?.width_pt}pt`
                  : undefined,
                '--flow-connector-length':
                  connectorDirection === 'from_above' ? `${spaceBefore}pt` : undefined,
              } as CSSProperties;
              return (
                <Fragment key={key}>
                  {sectionRuleBeforeRowIndex === rowIndex && (
                    <hr
                      className="flow-section-rule"
                      style={
                        contentFollowsHeader && rowIndex === 0 ? { marginBlockStart: 0 } : undefined
                      }
                    />
                  )}
                  {ruleBefore && ruleBefore.width_pt > 0 && (
                    <hr
                      className="flow-section-rule flow-row-rule"
                      data-source-rule-before="true"
                      style={{
                        marginBlockStart:
                          contentFollowsHeader && rowIndex === 0 && !sectionRuleAtContentStart
                            ? 0
                            : undefined,
                        marginBlockEnd:
                          ruleBefore.space_after_pt === undefined
                            ? undefined
                            : `${ruleBefore.space_after_pt}pt`,
                        borderBlockStartColor: ruleBefore.color,
                        borderBlockStartWidth: `${ruleBefore.width_pt}pt`,
                      }}
                    />
                  )}
                  <div
                    className="flow-print-row"
                    data-connector={connectorDirection}
                    data-center-single-region={centerSingleRegion || undefined}
                    data-page-break-before={pageBreakBefore || undefined}
                    data-table-continuation-before={continuationBefore || undefined}
                    data-table-continuation-after={continuationAfter || undefined}
                    style={{
                      ...rowStyle,
                      marginBlockStart:
                        continuationBefore ||
                        (contentFollowsHeader &&
                          rowIndex === 0 &&
                          !ruleBefore &&
                          !sectionRuleAtContentStart &&
                          sectionRuleBeforeRowIndex !== 0)
                          ? 0
                          : spaceBefore === undefined
                            ? undefined
                            : `${spaceBefore}pt`,
                      marginBlockEnd:
                        hasInlineSpaceAfter ||
                        nextVisibleRow?.spaceBefore !== undefined ||
                        explicitBlockSpacing
                          ? 0
                          : undefined,
                    }}
                  >
                    {headerLeftText && headerRightText ? (
                      <div className="flow-print-row-header-pair">
                        <span className="flow-print-row-header-left" style={rowHeaderLeftStyle}>
                          {headerLeftText}
                        </span>
                        <span className="flow-print-row-header-pair-right" style={headerRightStyle}>
                          {headerRightText}
                        </span>
                      </div>
                    ) : headerLeftText ? (
                      <div className="flow-print-row-header-left" style={rowHeaderLeftStyle}>
                        {headerLeftText}
                      </div>
                    ) : headerRightText ? (
                      <div className="flow-print-row-header-right" style={headerRightStyle}>
                        {headerRightText}
                      </div>
                    ) : null}
                    {regions.map((region, regionIndex) => (
                      <section
                        key={
                          region.stack_regions?.[0]?.blocks[0]?.id ??
                          region.blocks[0]?.id ??
                          `${rowIndex}:${regionIndex}`
                        }
                        className="flow-print-region"
                        data-band={region.band || undefined}
                        data-flow={region.flow ?? 'stack'}
                        data-bounded-left-rule={hasBoundedLeftRule(region) ? 'true' : undefined}
                        aria-label={region.label}
                        style={printRegionStyle(region)}
                      >
                        {hasBoundedLeftRule(region) && (
                          <span
                            aria-hidden="true"
                            className="flow-region-left-rule-clip"
                            style={leftRuleClipStyle(region)}
                          >
                            <span
                              className="flow-region-left-rule"
                              style={leftRuleDecorationStyle(region)}
                            />
                          </span>
                        )}
                        {region.label && (
                          <p
                            className="flow-region-label"
                            style={
                              region.label_style
                                ? mastheadStyle(region.label_style, 'left')
                                : undefined
                            }
                          >
                            {region.label}
                          </p>
                        )}
                        {region.stack_regions?.length ? (
                          <div
                            className="flow-print-region-stack"
                            style={{ gap: `${region.stack_gap_pt ?? 0}pt` }}
                          >
                            {region.stack_regions.map((stackRegion) => (
                              <section
                                key={stackRegion.blocks[0].id}
                                className="flow-print-region flow-print-stack-child"
                                data-band={stackRegion.band || undefined}
                                data-bounded-left-rule={
                                  hasBoundedLeftRule(stackRegion) ? 'true' : undefined
                                }
                                aria-label={stackRegion.label}
                                style={printRegionStyle(stackRegion)}
                              >
                                {stackRegion.label && (
                                  <p
                                    className="flow-region-label"
                                    style={
                                      stackRegion.label_style
                                        ? mastheadStyle(stackRegion.label_style, 'left')
                                        : undefined
                                    }
                                  >
                                    {stackRegion.label}
                                  </p>
                                )}
                                {renderRegionBlocks(stackRegion)}
                              </section>
                            ))}
                          </div>
                        ) : (
                          renderRegionBlocks(region)
                        )}
                      </section>
                    ))}
                  </div>
                  {sectionRuleAfterRowIndex === rowIndex && <hr className="flow-section-rule" />}
                </Fragment>
              );
            },
          )}
          {blocks
            .filter((block) => !placed.has(block.id) && !headerRightBlockIds.has(block.id))
            .map((block) => (
              <Fragment key={block.id}>{renderBlock(block)}</Fragment>
            ))}
        </div>
        {showFooter && (
          <footer className="flow-paper-footer" style={footerStyle}>
            {footer && <span className="flow-paper-footer-text">{footer}</span>}
            {footerBlocks.map((block, index) => (
              <Fragment key={block.id}>
                {index > 0 || footer ? ' ' : null}
                {renderBlock(block)}
              </Fragment>
            ))}
          </footer>
        )}
      </LockedValueNotices>
    </article>
  );
}
