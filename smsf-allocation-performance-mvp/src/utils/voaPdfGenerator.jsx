/**
 * Value of Advice PDF Generator (Client-Side) - Findex Branded
 * 
 * Redesigned for:
 * - Client-focused, plain English communication
 * - Findex orange branding (#E85A1B)
 * - Professional, reassuring tone
 * - Clear compliance positioning
 * - Dynamic data only (no hardcoded figures)
 * 
 * Uses @react-pdf/renderer to generate PDFs directly in the browser.
 */

import React from 'react';
export const __VOA_EXPORT_TEST__ = "ok";
import { pdf, Document, Page, Text, View, StyleSheet, Font } from '@react-pdf/renderer';

// ============================================================================
// FINDEX BRAND COLORS
// ============================================================================
const COLORS = {
  // Primary Brand
  findexOrange: '#E85A1B',
  findexOrangeLight: '#FEF3EE',
  findexOrangeMuted: '#F5A574',
  
  // Neutrals
  darkNavy: '#1a1a2e',
  charcoal: '#2d2d44',
  slate: '#4a4a68',
  
  // Text
  textPrimary: '#1f2937',
  textSecondary: '#4b5563',
  textMuted: '#6b7280',
  textLight: '#9ca3af',
  
  // Backgrounds
  white: '#ffffff',
  offWhite: '#fafafa',
  lightGray: '#f3f4f6',
  mediumGray: '#e5e7eb',
  
  // Semantic
  positive: '#059669',
  positiveLight: '#d1fae5',
  neutral: '#3b82f6',
  neutralLight: '#dbeafe',
};

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

/**
 * Format currency as AUD with no decimals
 */
function formatCurrency(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return `$${Math.round(value).toLocaleString('en-AU')}`;
}

/**
 * Format percentage with optional sign
 */
function formatPercent(value, decimals = 2, showSign = false) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const sign = showSign && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(decimals)}%`;
}

/**
 * Format date for display
 */
function formatDate(dateStr) {
  if (!dateStr) {
    return new Date().toLocaleDateString('en-AU', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  }
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-AU', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  } catch {
    return dateStr;
  }
}

/**
 * Get friendly classification name
 */
function getFriendlyClassification(classification) {
  const classificationMap = {
    'growth': 'Growth-oriented',
    'balanced': 'Balanced',
    'conservative': 'Conservative',
    'high_growth': 'High Growth',
    'moderate': 'Moderate',
    'defensive': 'Defensive',
    'aggressive': 'Aggressive',
  };
  if (!classification) return 'Not specified';
  return classificationMap[classification.toLowerCase()] || 
    classification.charAt(0).toUpperCase() + classification.slice(1);
}

// ============================================================================
// PDF STYLES
// ============================================================================
const styles = StyleSheet.create({
  // Page Layout
  page: {
    padding: 0,
    fontFamily: 'Helvetica',
    backgroundColor: COLORS.white,
  },
  content: {
    padding: 40,
    paddingTop: 20,
  },
  
  // Header Banner
  headerBanner: {
    backgroundColor: COLORS.findexOrange,
    paddingVertical: 24,
    paddingHorizontal: 40,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: COLORS.white,
    letterSpacing: 0.5,
  },
  headerSubtitle: {
    fontSize: 11,
    color: COLORS.white,
    opacity: 0.9,
    marginTop: 4,
  },
  
  // Section Styles
  section: {
    marginTop: 20,
    marginBottom: 8,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 6,
    borderBottomWidth: 2,
    borderBottomColor: COLORS.findexOrange,
  },
  sectionIcon: {
    width: 20,
    height: 20,
    marginRight: 8,
    backgroundColor: COLORS.findexOrangeLight,
    borderRadius: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sectionIconText: {
    fontSize: 10,
    color: COLORS.findexOrange,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: COLORS.darkNavy,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  
  // Typography
  bodyText: {
    fontSize: 10,
    lineHeight: 1.6,
    color: COLORS.textSecondary,
    marginBottom: 8,
  },
  boldText: {
    fontWeight: 'bold',
  },
  helperText: {
    fontSize: 9,
    lineHeight: 1.5,
    color: COLORS.textMuted,
    fontStyle: 'italic',
    marginTop: 6,
    paddingLeft: 8,
    borderLeftWidth: 2,
    borderLeftColor: COLORS.mediumGray,
  },
  
  // Highlight Card (for key figures)
  highlightCard: {
    backgroundColor: COLORS.findexOrangeLight,
    borderRadius: 8,
    padding: 20,
    marginVertical: 12,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.findexOrange,
  },
  highlightCardSuccess: {
    backgroundColor: COLORS.positiveLight,
    borderLeftColor: COLORS.positive,
  },
  highlightValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: COLORS.findexOrange,
    textAlign: 'center',
    marginBottom: 6,
  },
  highlightValueSuccess: {
    color: COLORS.positive,
  },
  highlightLabel: {
    fontSize: 10,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 10,
  },
  highlightDescription: {
    fontSize: 10,
    lineHeight: 1.5,
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingHorizontal: 10,
  },
  
  // Success Badge
  successBadge: {
    alignSelf: 'center',
    backgroundColor: COLORS.positive,
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 20,
    marginBottom: 12,
  },
  successBadgeText: {
    color: COLORS.white,
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  
  // Metrics Row
  metricsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 12,
  },
  metricCard: {
    width: '31%',
    backgroundColor: COLORS.lightGray,
    borderRadius: 8,
    padding: 14,
    alignItems: 'center',
  },
  metricCardHighlight: {
    backgroundColor: COLORS.findexOrangeLight,
    borderWidth: 1,
    borderColor: COLORS.findexOrangeMuted,
  },
  metricLabel: {
    fontSize: 8,
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
    textAlign: 'center',
  },
  metricValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
  },
  metricValuePositive: {
    color: COLORS.positive,
  },
  metricValueHighlight: {
    color: COLORS.findexOrange,
  },
  
  // Table Styles
  table: {
    marginVertical: 12,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.mediumGray,
  },
  tableHeader: {
    backgroundColor: COLORS.darkNavy,
  },
  tableHeaderText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: 'bold',
    padding: 10,
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  tableCell: {
    padding: 10,
    fontSize: 10,
    textAlign: 'center',
    color: COLORS.textPrimary,
  },
  tableCellFirst: {
    textAlign: 'left',
    fontWeight: 'bold',
    color: COLORS.textSecondary,
  },
  tableCellHighlight: {
    color: COLORS.findexOrange,
    fontWeight: 'bold',
  },
  tableCellPositive: {
    color: COLORS.positive,
    fontWeight: 'bold',
  },
  tableRowAlt: {
    backgroundColor: COLORS.offWhite,
  },
  
  // Bullet List
  bulletList: {
    marginVertical: 8,
  },
  bulletItem: {
    flexDirection: 'row',
    marginBottom: 6,
    paddingLeft: 4,
  },
  bulletPoint: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.findexOrange,
    marginTop: 4,
    marginRight: 10,
  },
  bulletText: {
    fontSize: 10,
    color: COLORS.textSecondary,
    flex: 1,
    lineHeight: 1.5,
  },
  
  // Info Box
  infoBox: {
    backgroundColor: COLORS.neutralLight,
    borderRadius: 6,
    padding: 12,
    marginVertical: 10,
  },
  infoBoxText: {
    fontSize: 9,
    color: COLORS.neutral,
    lineHeight: 1.5,
  },
  
  // Compliance Section
  complianceSection: {
    marginTop: 24,
    paddingTop: 16,
    borderTopWidth: 2,
    borderTopColor: COLORS.findexOrange,
  },
  complianceTitle: {
    fontSize: 11,
    fontWeight: 'bold',
    color: COLORS.darkNavy,
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  complianceBox: {
    backgroundColor: COLORS.lightGray,
    borderRadius: 6,
    padding: 14,
    marginBottom: 10,
  },
  complianceStatement: {
    fontSize: 9,
    color: COLORS.textPrimary,
    lineHeight: 1.5,
    fontWeight: 'bold',
  },
  disclaimerText: {
    fontSize: 8,
    color: COLORS.textMuted,
    lineHeight: 1.5,
    marginTop: 8,
  },
  
  // Footer
  footer: {
    position: 'absolute',
    bottom: 20,
    left: 40,
    right: 40,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: COLORS.mediumGray,
  },
  footerText: {
    fontSize: 8,
    color: COLORS.textLight,
  },
  footerBrand: {
    fontSize: 8,
    color: COLORS.findexOrange,
    fontWeight: 'bold',
  },
});

// ============================================================================
// PDF DOCUMENT COMPONENT
// ============================================================================
const ValueOfAdvicePDF = ({ data }) => {
  const {
    fundTitle = 'Your Investment Portfolio',
    asAtDate,
    exceedsBenchmark = false,
    alpha = 0,
    valueOfAdvice = 0,
    fundReturn = 0,
    benchmarkReturn = 0,
    benchmarkName = 'Benchmark',
    totalValue = 0,
    classification = 'unknown',
    topAssetClasses = [],
  } = data;

  const formattedDate = formatDate(asAtDate);
  const friendlyClassification = getFriendlyClassification(classification);
  const absoluteAlpha = Math.abs(alpha);

  return (
    <Document>
      <Page size="A4" style={styles.page}>
        {/* Orange Header Banner */}
        <View style={styles.headerBanner}>
          <Text style={styles.headerTitle}>Value of Advice Report</Text>
          <Text style={styles.headerSubtitle}>
            {fundTitle} • Analysis as at {formattedDate}
          </Text>
        </View>

        <View style={styles.content}>
          {/* ============================================================== */}
          {/* EXECUTIVE SUMMARY - Client-First Language */}
          {/* ============================================================== */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <Text style={styles.sectionIconText}>◆</Text>
              </View>
              <Text style={styles.sectionTitle}>Summary</Text>
            </View>
            
            {exceedsBenchmark ? (
              <View style={[styles.highlightCard, styles.highlightCardSuccess]}>
                <View style={styles.successBadge}>
                  <Text style={styles.successBadgeText}>POSITIVE OUTCOME</Text>
                </View>
                <Text style={styles.highlightDescription}>
                  Good news — based on the analysis period, your fund has performed ahead of 
                  the comparable benchmark ({benchmarkName}). Your fund achieved a return 
                  of {formatPercent(fundReturn, 2)} compared to the benchmark return 
                  of {formatPercent(benchmarkReturn, 2)}.
                </Text>
                <Text style={[styles.helperText, { marginTop: 12, textAlign: 'center', borderLeftWidth: 0 }]}>
                  This comparison is for informational purposes and reflects past performance only.
                </Text>
              </View>
            ) : (
              <View style={styles.highlightCard}>
                <Text style={[styles.highlightValue]}>
                  {formatCurrency(valueOfAdvice)}
                </Text>
                <Text style={styles.highlightLabel}>
                  Estimated Annual Opportunity
                </Text>
                <Text style={styles.highlightDescription}>
                  Based on a comparison with an appropriate benchmark ({benchmarkName}), 
                  this analysis highlights an estimated gap between your fund's recent 
                  performance and the benchmark return. This figure illustrates what the 
                  difference in performance could represent in dollar terms, and may 
                  indicate an opportunity for review.
                </Text>
              </View>
            )}

            <Text style={styles.bodyText}>
              This report compares your fund's performance over the past year against 
              the {benchmarkName}, which serves as a reference point for portfolios 
              with a similar investment approach. The purpose is to provide context 
              for understanding how your fund has performed relative to this reference.
            </Text>
          </View>

          {/* ============================================================== */}
          {/* PERFORMANCE OVERVIEW - Simplified Language */}
          {/* ============================================================== */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <Text style={styles.sectionIconText}>◆</Text>
              </View>
              <Text style={styles.sectionTitle}>Performance Overview</Text>
            </View>

            {/* Key Metrics Cards */}
            <View style={styles.metricsContainer}>
              <View style={styles.metricCard}>
                <Text style={styles.metricLabel}>Your Fund Return</Text>
                <Text style={[
                  styles.metricValue,
                  fundReturn >= 0 && styles.metricValuePositive
                ]}>
                  {formatPercent(fundReturn, 2)}
                </Text>
              </View>
              <View style={styles.metricCard}>
                <Text style={styles.metricLabel}>Benchmark Return</Text>
                <Text style={styles.metricValue}>
                  {formatPercent(benchmarkReturn, 2)}
                </Text>
              </View>
              <View style={[styles.metricCard, styles.metricCardHighlight]}>
                <Text style={styles.metricLabel}>Difference</Text>
                <Text style={[
                  styles.metricValue,
                  alpha >= 0 ? styles.metricValuePositive : styles.metricValueHighlight
                ]}>
                  {formatPercent(alpha, 2, true)}
                </Text>
              </View>
            </View>

            {/* Performance Table */}
            <View style={styles.table}>
              <View style={[styles.tableRow, styles.tableHeader]}>
                <Text style={[styles.tableHeaderText, { width: '40%' }]}>Measure</Text>
                <Text style={[styles.tableHeaderText, { width: '20%' }]}>Your Fund</Text>
                <Text style={[styles.tableHeaderText, { width: '20%' }]}>Benchmark</Text>
                <Text style={[styles.tableHeaderText, { width: '20%' }]}>Difference</Text>
              </View>
              <View style={styles.tableRow}>
                <Text style={[styles.tableCell, styles.tableCellFirst, { width: '40%' }]}>
                  1-Year Return
                </Text>
                <Text style={[styles.tableCell, { width: '20%' }]}>
                  {formatPercent(fundReturn, 2)}
                </Text>
                <Text style={[styles.tableCell, { width: '20%' }]}>
                  {formatPercent(benchmarkReturn, 2)}
                </Text>
                <Text style={[
                  styles.tableCell,
                  { width: '20%' },
                  alpha >= 0 ? styles.tableCellPositive : styles.tableCellHighlight
                ]}>
                  {formatPercent(alpha, 2, true)}
                </Text>
              </View>
              <View style={[styles.tableRow, styles.tableRowAlt]}>
                <Text style={[styles.tableCell, styles.tableCellFirst, { width: '40%' }]}>
                  Current Portfolio Value
                </Text>
                <Text style={[styles.tableCell, { width: '20%' }]}>
                  {formatCurrency(totalValue)}
                </Text>
                <Text style={[styles.tableCell, { width: '20%' }]}>—</Text>
                <Text style={[styles.tableCell, { width: '20%' }]}>—</Text>
              </View>
            </View>

            {/* Helper Explanation */}
            <Text style={styles.helperText}>
              A benchmark is a standard reference point used to evaluate investment performance. 
              Benchmarks are typically constructed to reflect the performance of a particular 
              market or investment strategy, helping you understand how your fund compares to 
              similar investments.
            </Text>
          </View>

          {/* ============================================================== */}
          {/* VALUE OF ADVICE EXPLANATION */}
          {/* ============================================================== */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <Text style={styles.sectionIconText}>◆</Text>
              </View>
              <Text style={styles.sectionTitle}>Understanding This Analysis</Text>
            </View>

            {exceedsBenchmark ? (
              <View>
                <Text style={styles.bodyText}>
                  Your fund's performance has exceeded the benchmark during the analysis period. 
                  This means there is no estimated performance gap to report at this time.
                </Text>
                <View style={styles.infoBox}>
                  <Text style={styles.infoBoxText}>
                    While this is a positive result, we encourage regular reviews of your 
                    investment strategy to ensure it continues to align with your goals. 
                    Speaking with a licensed financial adviser can help you understand whether 
                    your current approach remains suitable for your circumstances.
                  </Text>
                </View>
              </View>
            ) : (
              <View>
                <Text style={styles.bodyText}>
                  The "Value of Advice" figure shown above is a hypothetical illustration 
                  designed to show the potential impact that small differences in performance 
                  can have over time. It is calculated by applying the performance gap to 
                  your current portfolio value.
                </Text>
                
                <View style={styles.bulletList}>
                  <View style={styles.bulletItem}>
                    <View style={styles.bulletPoint} />
                    <Text style={styles.bulletText}>
                      <Text style={styles.boldText}>Portfolio Value:</Text> {formatCurrency(totalValue)}
                    </Text>
                  </View>
                  <View style={styles.bulletItem}>
                    <View style={styles.bulletPoint} />
                    <Text style={styles.bulletText}>
                      <Text style={styles.boldText}>Performance Difference:</Text> {formatPercent(absoluteAlpha, 2)}
                    </Text>
                  </View>
                  <View style={styles.bulletItem}>
                    <View style={styles.bulletPoint} />
                    <Text style={styles.bulletText}>
                      <Text style={styles.boldText}>Estimated Opportunity:</Text> {formatCurrency(valueOfAdvice)} per year
                    </Text>
                  </View>
                </View>

                <View style={styles.infoBox}>
                  <Text style={styles.infoBoxText}>
                    This figure does not represent a guaranteed outcome or a promise of 
                    future returns. It is intended as a conversation starter to help you 
                    consider whether a professional review of your investment strategy may 
                    be beneficial.
                  </Text>
                </View>
              </View>
            )}
          </View>

          {/* ============================================================== */}
          {/* ASSET ALLOCATION */}
          {/* ============================================================== */}
          {topAssetClasses.length > 0 && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View style={styles.sectionIcon}>
                  <Text style={styles.sectionIconText}>◆</Text>
                </View>
                <Text style={styles.sectionTitle}>Current Asset Allocation</Text>
              </View>

              <Text style={styles.bodyText}>
                This shows how your fund is currently invested across major asset classes. 
                Understanding your asset allocation can help you see where your money is 
                invested and whether this aligns with your investment objectives.
              </Text>

              <View style={styles.table}>
                <View style={[styles.tableRow, styles.tableHeader]}>
                  <Text style={[styles.tableHeaderText, { width: '50%' }]}>Asset Class</Text>
                  <Text style={[styles.tableHeaderText, { width: '25%' }]}>Value</Text>
                  <Text style={[styles.tableHeaderText, { width: '25%' }]}>Allocation</Text>
                </View>
                {topAssetClasses.map((asset, index) => (
                  <View key={index} style={[styles.tableRow, index % 2 === 1 && styles.tableRowAlt]}>
                    <Text style={[styles.tableCell, styles.tableCellFirst, { width: '50%' }]}>
                      {asset.name || 'Other'}
                    </Text>
                    <Text style={[styles.tableCell, { width: '25%' }]}>
                      {formatCurrency(asset.value)}
                    </Text>
                    <Text style={[styles.tableCell, { width: '25%' }]}>
                      {formatPercent(asset.percent, 1)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* ============================================================== */}
          {/* METHODOLOGY */}
          {/* ============================================================== */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <View style={styles.sectionIcon}>
                <Text style={styles.sectionIconText}>◆</Text>
              </View>
              <Text style={styles.sectionTitle}>How This Analysis Was Prepared</Text>
            </View>

            <View style={styles.bulletList}>
              <View style={styles.bulletItem}>
                <View style={styles.bulletPoint} />
                <Text style={styles.bulletText}>
                  <Text style={styles.boldText}>Benchmark Used:</Text> {benchmarkName}
                </Text>
              </View>
              <View style={styles.bulletItem}>
                <View style={styles.bulletPoint} />
                <Text style={styles.bulletText}>
                  <Text style={styles.boldText}>Fund Style:</Text> {friendlyClassification}
                </Text>
              </View>
              <View style={styles.bulletItem}>
                <View style={styles.bulletPoint} />
                <Text style={styles.bulletText}>
                  <Text style={styles.boldText}>Analysis Period:</Text> 1 Year (Time-Weighted Return)
                </Text>
              </View>
              <View style={styles.bulletItem}>
                <View style={styles.bulletPoint} />
                <Text style={styles.bulletText}>
                  <Text style={styles.boldText}>Data as at:</Text> {formattedDate}
                </Text>
              </View>
            </View>
          </View>

          {/* ============================================================== */}
          {/* COMPLIANCE & DISCLAIMERS - Prominent */}
          {/* ============================================================== */}
          <View style={styles.complianceSection}>
            <Text style={styles.complianceTitle}>Important Information</Text>
            
            <View style={styles.complianceBox}>
              <Text style={styles.complianceStatement}>
                This report is provided for information purposes only and does not constitute 
                financial advice, a recommendation, or an opinion.
              </Text>
            </View>
            
            <View style={styles.complianceBox}>
              <Text style={styles.complianceStatement}>
                Past performance is not a reliable indicator of future performance.
              </Text>
            </View>

            <Text style={styles.disclaimerText}>
              The information contained in this report is general in nature and has been prepared 
              without taking into account your objectives, financial situation, or needs. Before 
              acting on any information in this report, you should consider its appropriateness 
              having regard to your own circumstances. We recommend that you seek independent 
              financial advice from a licensed financial adviser before making any investment 
              decisions.
            </Text>
            
            <Text style={styles.disclaimerText}>
              The "Value of Advice" calculation represents a hypothetical estimate based on 
              historical data and should not be relied upon as a prediction or guarantee of 
              future outcomes. Actual investment performance may differ materially from the 
              estimates shown. Benchmark returns used in this analysis are illustrative and 
              may not precisely reflect actual market index performance.
            </Text>
          </View>
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Generated {new Date().toLocaleDateString('en-AU', { 
              year: 'numeric', 
              month: 'long', 
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
          <Text style={styles.footerBrand}>SMSF Intelligence Platform</Text>
        </View>
      </Page>
    </Document>
  );
};

// ============================================================================
// PDF GENERATION & DOWNLOAD
// ============================================================================

/**
 * Generate and download the PDF
 * 
 * @param {Object} voaResult - The Value of Advice calculation result
 * @returns {Promise<boolean>}
 */
export async function generateAndDownloadPDF(voaResult) {
  try {
    // Generate PDF blob
    const blob = await pdf(<ValueOfAdvicePDF data={voaResult} />).toBlob();
    
    // Create download link
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    
    // Generate filename
    const dateStr = new Date().toISOString().split('T')[0];
    const fundName = (voaResult.fundTitle || 'Portfolio')
      .replace(/[^a-zA-Z0-9]/g, '-')
      .replace(/-+/g, '-')
      .toLowerCase();
    link.download = `value-of-advice-${fundName}-${dateStr}.pdf`;
    
    // Trigger download
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    // Cleanup
    URL.revokeObjectURL(url);
    
    return true;
  } catch (error) {
    console.error('Error generating PDF:', error);
    throw error;
  }
}

export default ValueOfAdvicePDF;