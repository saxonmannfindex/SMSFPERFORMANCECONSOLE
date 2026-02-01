// PRESENTATION-GRADE FINANCIAL DASHBOARD
// Designed for: Executive board decks, screenshots, presentations
// Aesthetic: Clean Findex enterprise style with white cards and orange accents
// 
// REFACTORED: All displayed values are now derived from the fund model.
// No hard-coded numbers - the dashboard dynamically reflects parsed report data.

import React, { useState, useCallback } from 'react';
import ValueOfAdviceCard, { calculateValueOfAdvice } from "../utils/ValueOfAdvice.jsx";
import { generateAndDownloadPDF } from "../utils/voaPdfGenerator.jsx";
import { __VOA_EXPORT_TEST__ } from "../utils/voaPdfGenerator.jsx";
console.log("__VOA_EXPORT_TEST__", __VOA_EXPORT_TEST__);





/**
 * Format a number as currency with appropriate suffix (K, M, B)
 */
function formatCurrencyCompact(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const absValue = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  
  if (absValue >= 1_000_000_000) {
    return `${sign}$${(absValue / 1_000_000_000).toFixed(2)}B`;
  }
  if (absValue >= 1_000_000) {
    return `${sign}$${(absValue / 1_000_000).toFixed(2)}M`;
  }
  if (absValue >= 1_000) {
    return `${sign}$${Math.round(absValue / 1_000)}K`;
  }
  return `${sign}$${absValue.toFixed(0)}`;
}

/**
 * Format large currency for hero display (split into number and suffix)
 */
function formatHeroCurrency(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return { number: '—', suffix: '' };
  }
  const absValue = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  
  if (absValue >= 1_000_000_000) {
    return { number: `${sign}$${(absValue / 1_000_000_000).toFixed(2)}`, suffix: 'B' };
  }
  if (absValue >= 1_000_000) {
    return { number: `${sign}$${(absValue / 1_000_000).toFixed(2)}`, suffix: 'M' };
  }
  if (absValue >= 1_000) {
    return { number: `${sign}$${Math.round(absValue / 1_000)}`, suffix: 'K' };
  }
  return { number: `${sign}$${absValue.toFixed(0)}`, suffix: '' };
}

/**
 * Format a percentage with sign
 */
function formatPercent(value, decimals = 2, showSign = false) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const sign = showSign && value > 0 ? '+' : '';
  return `${sign}${value.toFixed(decimals)}%`;
}

/**
 * Format a date string for display
 */
function formatDate(dateStr) {
  if (!dateStr) return '—';
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  } catch {
    return dateStr;
  }
}

/**
 * Format a date for short period display (e.g., "Jul 2025")
 */
function formatPeriodDate(dateStr) {
  if (!dateStr) return '—';
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'short'
    });
  } catch {
    return dateStr;
  }
}

/**
 * Capitalize first letter of a string
 */
function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

/**
 * Get risk level label from classification
 */
function getRiskLevel(classification) {
  const levels = {
    defensive: 'Low Risk',
    balanced: 'Medium Risk',
    growth: 'High Risk',
    unknown: '—'
  };
  return levels[classification] || '—';
}

/**
 * Get fund title based on classification
 */
function getFundTitle(classification) {
  const titles = {
    defensive: 'Defensive Income Fund',
    balanced: 'Balanced Growth Fund',
    growth: 'Growth Strategy Fund',
    unknown: 'Investment Portfolio'
  };
  return titles[classification] || 'Investment Portfolio';
}

/**
 * Asset class color mapping
 */
const ASSET_CLASS_COLORS = {
  'Australian Equities': '#F04B23',
  'Australian Fixed Interest': '#94a3b8',
  'Cash': '#ecc94b',
  'Direct Property': '#10b981',
  'International Equities': '#9f7aea',
  'International Fixed Interest': '#6366f1',
  'Listed Property': '#ed8936',
  'Other': '#718096',
  'Unknown': '#a0aec0',
  'Foreign Cash': '#fbbf24',
  'Mortgages': '#78716c'
};

/**
 * Asset class short labels for display
 */
const ASSET_CLASS_LABELS = {
  'Australian Equities': 'AU Equities',
  'Australian Fixed Interest': 'AU Fixed Interest',
  'Cash': 'Cash',
  'Direct Property': 'Direct Property',
  'International Equities': 'Intl Equities',
  'International Fixed Interest': 'Intl Fixed Interest',
  'Listed Property': 'Listed Property',
  'Other': 'Other',
  'Unknown': 'Unknown',
  'Foreign Cash': 'Foreign Cash',
  'Mortgages': 'Mortgages'
};

/**
 * Calculate bar height based on percentage (for benchmark comparison)
 * Maps percentage to pixel height, with a baseline for visibility
 */
function calcBarHeight(percent, maxHeight = 100) {
  if (percent === null || percent === undefined || !Number.isFinite(percent)) {
    return 0;
  }
  // Scale: 0% = 0px, ~20% = maxHeight
  const scaled = Math.min(Math.abs(percent) / 20 * maxHeight, maxHeight);
  return Math.max(scaled, 10); // minimum 10px for visibility
}

export default function FinancialDashboard({ fund, onReset, onRerunAnalysis }) {
  // === STATE FOR NEW FEATURES ===
  const [showVOACard, setShowVOACard] = useState(false);
  const [voaResult, setVoaResult] = useState(null);
  const [isGeneratingPDF, setIsGeneratingPDF] = useState(false);
  const [isRerunning, setIsRerunning] = useState(false);
  
  // === HANDLERS FOR NEW FEATURES ===
  
  /**
   * Handle "Re-run Analysis" button click
   * Recomputes analysis using already-uploaded parsed data
   */
  const handleRerunAnalysis = useCallback(async () => {
    if (!fund || isRerunning) return;
    
    setIsRerunning(true);
    try {
      // Call the parent's re-run handler if provided
      if (onRerunAnalysis) {
        await onRerunAnalysis();
      }
      // Brief delay for UI feedback
      await new Promise(resolve => setTimeout(resolve, 300));
    } finally {
      setIsRerunning(false);
    }
  }, [fund, isRerunning, onRerunAnalysis]);
  
  /**
   * Handle "Generate Value of Advice" button click
   * Computes VOA and shows the card
   */
  const handleGenerateVOA = useCallback(() => {
    if (!fund) return;
    
    const result = calculateValueOfAdvice(fund);
    setVoaResult(result);
    setShowVOACard(true);
  }, [fund]);
  
  /**
   * Handle PDF generation
   */
  const handleGeneratePDF = useCallback(async () => {
    if (!voaResult || !voaResult.valid) return;
    
    setIsGeneratingPDF(true);
    try {
    await generateAndDownloadPDF(voaResult);
    } catch (error) {
      console.error('Error generating PDF:', error);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setIsGeneratingPDF(false);
    }
  }, [voaResult]);
  
  /**
   * Close the VOA card
   */
  const handleCloseVOA = useCallback(() => {
    setShowVOACard(false);
  }, []);
  
  // === EXTRACT ALL DATA FROM FUND MODEL ===
  
  // Classification data
  const classification = fund?.classification?.classification || 'unknown';
  const growthPercent = fund?.classification?.growthPercent ?? 0;
  const defensivePercent = fund?.classification?.defensivePercent ?? 0;
  const otherPercent = fund?.classification?.otherPercent ?? 0;
  
  // Asset allocation data
  const totalValue = fund?.assetAllocation?.totalValue || fund?.performance?.endingValue || null;
  const assetClasses = fund?.assetAllocation?.assetClasses || [];
  const asAtDate = fund?.assetAllocation?.asAtDate || null;
  
  // Performance data
  const dollarReturn = fund?.performance?.dollarReturn || null;
  const periodStart = fund?.performance?.period?.start || null;
  const periodEnd = fund?.performance?.period?.end || null;
  const oneYearReturn = fund?.performance?.twr?.oneYear ?? null;
  const threeYearsReturn = fund?.performance?.twr?.threeYears ?? null;
  const sinceStartReturn = fund?.performance?.twr?.sinceStart ?? null;
  
  // Benchmark data
  const benchmarkName = fund?.benchmark?.name || 'Growth Benchmark';
  const benchmarkComparison = fund?.benchmarkComparison || {};
  
  // Performance score
  const performanceScore = fund?.performanceScore ?? null;
  
  // Fund metadata
  const fundId = fund?.fundId || '—';
  const lastUpdated = fund?.lastUpdated || null;
  
  // Derived insights
  const derivedInsights = fund?.derivedInsights || [];
  
  // === COMPUTED VALUES FOR DISPLAY ===
  
  // Hero currency display
  const heroTotal = formatHeroCurrency(totalValue);
  const heroDollarReturn = formatHeroCurrency(dollarReturn);
  
  // Period string
  const periodString = periodStart && periodEnd 
    ? `${formatPeriodDate(periodStart)} – ${formatPeriodDate(periodEnd)}`
    : '—';
  
  // Benchmark comparison values
  const oneYearBenchmark = benchmarkComparison?.oneYear?.benchmarkReturn ?? null;
  const oneYearDiff = benchmarkComparison?.oneYear?.difference ?? null;
  const sinceInceptionBenchmark = benchmarkComparison?.sinceInception?.benchmarkReturn ?? null;
  const sinceInceptionDiff = benchmarkComparison?.sinceInception?.difference ?? null;
  
  // Performance score for conic gradient (clamp between 0-100)
  const scorePercent = performanceScore !== null ? Math.min(Math.max(performanceScore, 0), 100) : 0;
  
  // Prepare asset class data for visualization
  const sortedAssetClasses = [...assetClasses]
    .filter(ac => ac.value && ac.value > 0)
    .sort((a, b) => (b.value || 0) - (a.value || 0));
  
  // Calculate percentages for asset classes
  const assetClassesWithPercent = sortedAssetClasses.map(ac => {
    const percent = totalValue > 0 ? (ac.value / totalValue) * 100 : 0;
    return {
      ...ac,
      percent: percent,
      color: ASSET_CLASS_COLORS[ac.name] || '#718096',
      label: ASSET_CLASS_LABELS[ac.name] || ac.name
    };
  });
  
  // Show ALL asset classes in the bar chart
  const topAssetClasses = assetClassesWithPercent;
  // Show top 8 in legend (or all if fewer)
  const allAssetClassesForLegend = assetClassesWithPercent;
  
  // Generate dynamic insights for the insights panel
  const displayInsights = generateDisplayInsights({
    classification,
    growthPercent,
    oneYearDiff,
    dollarReturn
  });

  // Shared grid template for legend consistency
  const legendGridCols = 'minmax(0, 1fr) 400px 55px';

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#f3f4f6',
      fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
    }}>
      {/* Orange Header */}
      <header style={{
        backgroundColor: '#F04B23',
        padding: '24px 48px',
      }}>
        <div style={{ maxWidth: '1400px', margin: '0 auto' }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
          }}>
            <div>
              <div style={{
                fontSize: '12px',
                letterSpacing: '2px',
                textTransform: 'uppercase',
                color: 'rgba(255,255,255,0.8)',
                marginBottom: '8px',
                fontWeight: '500'
              }}>
                Fund Analytics Report
              </div>
              <h1 style={{
                fontSize: '32px',
                fontWeight: '700',
                color: '#ffffff',
                margin: 0,
                letterSpacing: '-0.5px',
              }}>
                {getFundTitle(classification)}
              </h1>
              <div style={{
                marginTop: '8px',
                fontSize: '14px',
                color: 'rgba(255,255,255,0.8)'
              }}>
                As of {asAtDate ? formatDate(asAtDate) : (periodEnd ? formatDate(periodEnd) : '—')}
              </div>
            </div>
            
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main style={{
        maxWidth: '1600px',
        margin: '0 auto',
        padding: '52px 48px 64px',
      }}>
        {/* Action Buttons Row */}
        <div style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '12px',
          marginBottom: '24px',
        }}>
          {/* Re-run Analysis Button */}
          <button
            onClick={handleRerunAnalysis}
            disabled={isRerunning}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 20px',
              backgroundColor: '#ffffff',
              border: '1px solid #e5e7eb',
              borderRadius: '8px',
              color: '#374151',
              fontSize: '14px',
              fontWeight: '500',
              cursor: isRerunning ? 'wait' : 'pointer',
              opacity: isRerunning ? 0.6 : 1,
              transition: 'all 0.15s ease',
            }}
          >
            {isRerunning ? (
              <>
                <div style={{
                  width: '16px',
                  height: '16px',
                  border: '2px solid #e5e7eb',
                  borderTopColor: '#374151',
                  borderRadius: '50%',
                  animation: 'spin 1s linear infinite',
                }} />
                Re-running...
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 12a9 9 0 11-3.6-7.2"/>
                  <polyline points="21 3 21 9 15 9"/>
                </svg>
                Re-run Analysis
              </>
            )}
          </button>
          
          {/* Generate Value of Advice Button */}
          <button
            onClick={handleGenerateVOA}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 20px',
              backgroundColor: '#16a34a',
              border: 'none',
              borderRadius: '8px',
              color: '#ffffff',
              fontSize: '14px',
              fontWeight: '600',
              cursor: 'pointer',
              transition: 'all 0.15s ease',
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="12" y1="18" x2="12" y2="12"/>
              <line x1="9" y1="15" x2="15" y2="15"/>
            </svg>
            Generate Value of Advice
          </button>

          {/* New Analysis Button */}
          {onReset && (
            <button
              onClick={onReset}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 20px',
                backgroundColor: '#ffffff',
                border: '1px solid #e5e7eb',
                borderRadius: '8px',
                color: '#374151',
                fontSize: '14px',
                fontWeight: '500',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="12" y1="5" x2="12" y2="19"/>
                <line x1="5" y1="12" x2="19" y2="12"/>
              </svg>
              New Analysis
            </button>
          )}
        </div>

        {/* Value of Advice Card Overlay */}
        {showVOACard && (
          <div style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(17, 24, 39, 0.6)',
            backdropFilter: 'blur(4px)',
            WebkitBackdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '24px',
          }}>
            <div style={{ 
              maxWidth: '560px', 
              width: '100%', 
              maxHeight: '90vh', 
              overflow: 'auto',
              borderRadius: '16px',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
            }}>
              <ValueOfAdviceCard
                fund={fund}
                voaResult={voaResult}
                onClose={handleCloseVOA}
                onGeneratePDF={handleGeneratePDF}
                isGeneratingPDF={isGeneratingPDF}
              />
            </div>
          </div>
        )}

        {/* Primary KPIs Row */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '24px',
          marginBottom: '24px',
        }}>
          {/* Total Portfolio Value */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            padding: '24px',
            border: '1px solid #e5e7eb',
          }}>
            <div style={{
              fontSize: '11px',
              letterSpacing: '1px',
              textTransform: 'uppercase',
              color: '#6b7280',
              marginBottom: '12px',
              fontWeight: '500'
            }}>
              Total Portfolio Value
            </div>
            <div style={{
              fontSize: '36px',
              fontWeight: '700',
              color: '#111827',
              letterSpacing: '-1px',
            }}>
              {heroTotal.number}{heroTotal.suffix}
            </div>
          </div>

          {/* Period Return */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            padding: '24px',
            border: '1px solid #e5e7eb',
          }}>
            <div style={{
              fontSize: '11px',
              letterSpacing: '1px',
              textTransform: 'uppercase',
              color: '#6b7280',
              marginBottom: '12px',
              fontWeight: '500'
            }}>
              Period Return
            </div>
            <div style={{
              fontSize: '36px',
              fontWeight: '700',
              color: dollarReturn !== null && dollarReturn >= 0 ? '#111827' : '#dc2626',
              letterSpacing: '-1px',
            }}>
              {dollarReturn !== null ? (dollarReturn >= 0 ? '+' : '') : ''}{heroDollarReturn.number}{heroDollarReturn.suffix}
            </div>
            {dollarReturn !== null && dollarReturn >= 0 && (
              <div style={{
                marginTop: '8px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                color: '#16a34a',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="7" y1="17" x2="17" y2="7"/>
                  <polyline points="7 7 17 7 17 17"/>
                </svg>
                Strong Growth
              </div>
            )}
          </div>

          {/* 1-Year Return */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            padding: '24px',
            border: '1px solid #e5e7eb',
          }}>
            <div style={{
              fontSize: '11px',
              letterSpacing: '1px',
              textTransform: 'uppercase',
              color: '#6b7280',
              marginBottom: '12px',
              fontWeight: '500'
            }}>
              1-Year Return
            </div>
            <div style={{
              fontSize: '36px',
              fontWeight: '700',
              color: oneYearReturn !== null && oneYearReturn >= 0 ? '#111827' : '#dc2626',
              letterSpacing: '-1px',
            }}>
              {oneYearReturn !== null ? (oneYearReturn >= 0 ? '+' : '') : ''}{formatPercent(oneYearReturn, 2, false)}
            </div>
            {oneYearDiff !== null && (
              <div style={{
                marginTop: '8px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                color: oneYearDiff >= 0 ? '#16a34a' : '#dc2626',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="7" y1={oneYearDiff >= 0 ? "17" : "7"} x2="17" y2={oneYearDiff >= 0 ? "7" : "17"}/>
                  <polyline points={oneYearDiff >= 0 ? "7 7 17 7 17 17" : "7 17 17 17 17 7"}/>
                </svg>
                {formatPercent(oneYearDiff, 2, true)} vs benchmark
              </div>
            )}
          </div>
        </div>

        {/* Asset Allocation & Benchmark Row */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '1.5fr 1fr',
          gap: '24px',
          marginBottom: '24px',
        }}>
          {/* Asset Allocation - Pie Chart */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            padding: '24px',
            border: '1px solid #e5e7eb',
          }}>
            <div style={{
              fontSize: '11px',
              letterSpacing: '1px',
              textTransform: 'uppercase',
              color: '#6b7280',
              marginBottom: '20px',
              fontWeight: '500'
            }}>
              Asset Allocation
            </div>
            
            {topAssetClasses.length > 0 ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: '32px' }}>
                {/* Pie Chart SVG */}
                <svg width="240" height="240" viewBox="0 0 240 240" style={{ flexShrink: 0, minWidth: '240px', minHeight: '240px' }}>
                  {(() => {
                    const centerX = 120;
                    const centerY = 120;
                    const radius = 80;
                    let cumulativePercent = 0;
                    
                    const polarToCartesian = (cx, cy, r, angleInDegrees) => {
                      const angleInRadians = (angleInDegrees - 90) * Math.PI / 180;
                      return {
                        x: cx + (r * Math.cos(angleInRadians)),
                        y: cy + (r * Math.sin(angleInRadians))
                      };
                    };
                    
                    const describeArc = (cx, cy, r, startAngle, endAngle) => {
                      const start = polarToCartesian(cx, cy, r, endAngle);
                      const end = polarToCartesian(cx, cy, r, startAngle);
                      const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
                      return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y} Z`;
                    };
                    
                    return topAssetClasses.map((ac, i) => {
                      if (ac.percent <= 0) return null;
                      
                      const startAngle = cumulativePercent * 3.6;
                      const endAngle = (cumulativePercent + ac.percent) * 3.6;
                      
                      const segment = (
                        <g key={i}>
                          {ac.percent >= 99.9 ? (
                            <circle cx={centerX} cy={centerY} r={radius} fill={ac.color} stroke="#fff" strokeWidth="2" />
                          ) : (
                            <path
                              d={describeArc(centerX, centerY, radius, startAngle, endAngle)}
                              fill={ac.color}
                              stroke="#fff"
                              strokeWidth="2"
                            />
                          )}
                        </g>
                      );
                      
                      cumulativePercent += ac.percent;
                      return segment;
                    });
                  })()}
                </svg>
                
                {/* Legend with percentages and values */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  {/* Column Headers */}
                  <div style={{ 
                    display: 'grid',
                    gridTemplateColumns: legendGridCols,
                    alignItems: 'center', 
                    gap: '16px',
                    paddingBottom: '8px',
                    marginBottom: '8px',
                    borderBottom: '1px solid #e5e7eb'
                  }}>
                    <span style={{ 
                      fontSize: '11px', 
                      fontWeight: '600', 
                      color: '#6b7280',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px'
                    }}>
                      Asset Class
                    </span>
                    <span style={{ 
                      fontSize: '11px', 
                      fontWeight: '600', 
                      color: '#6b7280',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                      textAlign: 'center',
                      justifySelf: 'center'
                    }}>
                      Value
                    </span>
                    <span style={{ 
                      fontSize: '11px', 
                      fontWeight: '600', 
                      color: '#6b7280',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                      textAlign: 'right',
                      justifySelf: 'end'
                    }}>
                      %
                    </span>
                  </div>
                  
                  {/* Data Rows */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {allAssetClassesForLegend.map((item, i) => (
                      <div key={item.name} style={{ 
                        display: 'grid',
                        gridTemplateColumns: legendGridCols,
                        alignItems: 'center', 
                        gap: '16px',
                        padding: '4px 0'
                      }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                          <div style={{
                            width: '12px',
                            height: '12px',
                            borderRadius: '2px',
                            backgroundColor: item.color,
                            flexShrink: 0
                          }} />
                          <span style={{ 
                            fontSize: '13px', 
                            color: '#374151',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}>
                            {item.label}
                          </span>
                        </div>
                        <span style={{ 
                          fontSize: '13px', 
                          color: '#6b7280',
                          textAlign: 'center',
                          justifySelf: 'center'
                        }}>
                          {formatCurrencyCompact(item.value)}
                        </span>
                        <span style={{ 
                          fontSize: '13px', 
                          fontWeight: '600', 
                          color: '#111827',
                          textAlign: 'right',
                          justifySelf: 'end'
                        }}>
                          {item.percent.toFixed(1)}%
                        </span>
                      </div>
                    ))}
                  </div>
                  {/* Total row */}
                  <div style={{ 
                    marginTop: '12px', 
                    paddingTop: '12px', 
                    borderTop: '1px solid #e5e7eb',
                    display: 'grid',
                    gridTemplateColumns: legendGridCols,
                    alignItems: 'center',
                    gap: '16px'
                  }}>
                    <span style={{ fontSize: '13px', fontWeight: '600', color: '#374151' }}>Total:</span>
                    <span style={{ fontSize: '13px', fontWeight: '600', color: '#111827', textAlign: 'center', justifySelf: 'center' }}>
                      {formatCurrencyCompact(totalValue)}
                    </span>
                    <span style={{ fontSize: '13px', fontWeight: '700', color: '#111827', textAlign: 'right', justifySelf: 'end' }}>100.0%</span>
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ 
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                height: '200px',
                color: '#9ca3af',
                fontSize: '13px'
              }}>
                Upload asset allocation report for breakdown
              </div>
            )}
          </div>

          {/* Benchmark Comparison */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            padding: '24px',
            border: '1px solid #e5e7eb',
            display: 'flex',
            flexDirection: 'column',
          }}>
            <div style={{
              fontSize: '11px',
              letterSpacing: '1px',
              textTransform: 'uppercase',
              color: '#6b7280',
              marginBottom: '20px',
              fontWeight: '500'
            }}>
              vs {benchmarkName}
            </div>

            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'center',
              flex: 1,
              gap: '40px'
            }}>
              {/* Bar Chart */}
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: '24px' }}>
                {/* Fund Bar */}
                <div style={{ textAlign: 'center' }}>
                  <div style={{
                    fontSize: '20px',
                    fontWeight: '700',
                    color: '#F04B23',
                    marginBottom: '12px'
                  }}>
                    {formatPercent(oneYearReturn, 2)}
                  </div>
                  <div style={{
                    width: '90px',
                    height: `${calcBarHeight(oneYearReturn, 160)}px`,
                    backgroundColor: '#F04B23',
                    borderRadius: '6px 6px 0 0',
                  }} />
                  <div style={{
                    fontSize: '14px',
                    color: '#6b7280',
                    marginTop: '12px',
                    fontWeight: '500'
                  }}>Fund</div>
                </div>

                {/* Benchmark Bar */}
                <div style={{ textAlign: 'center' }}>
                  <div style={{
                    fontSize: '20px',
                    fontWeight: '700',
                    color: '#6b7280',
                    marginBottom: '12px'
                  }}>
                    {formatPercent(oneYearBenchmark, 2)}
                  </div>
                  <div style={{
                    width: '90px',
                    height: `${calcBarHeight(oneYearBenchmark, 160)}px`,
                    backgroundColor: '#d1d5db',
                    borderRadius: '6px 6px 0 0',
                  }} />
                  <div style={{
                    fontSize: '14px',
                    color: '#6b7280',
                    marginTop: '12px',
                    fontWeight: '500'
                  }}>Bench</div>
                </div>
              </div>

              {/* Alpha Badge */}
              {oneYearDiff !== null && (
                <div style={{
                  backgroundColor: oneYearDiff >= 0 ? '#f0fdf4' : '#fef2f2',
                  border: `1px solid ${oneYearDiff >= 0 ? '#bbf7d0' : '#fecaca'}`,
                  borderRadius: '12px',
                  padding: '20px 32px',
                  textAlign: 'center',
                }}>
                  <div style={{
                    fontSize: '12px',
                    fontWeight: '600',
                    color: oneYearDiff >= 0 ? '#16a34a' : '#dc2626',
                    letterSpacing: '1px',
                    marginBottom: '8px'
                  }}>ALPHA</div>
                  <div style={{
                    fontSize: '36px',
                    fontWeight: '700',
                    color: oneYearDiff >= 0 ? '#16a34a' : '#dc2626',
                  }}>{formatPercent(oneYearDiff, 2, true)}</div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Risk Profile & Key Insights Row */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '0.6fr 1.4fr',
          gap: '24px',
        }}>
          {/* Risk Profile */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            padding: '24px',
            border: '1px solid #e5e7eb',
          }}>
            <div style={{
              fontSize: '11px',
              letterSpacing: '1px',
              textTransform: 'uppercase',
              color: '#6b7280',
              marginBottom: '20px',
              fontWeight: '500'
            }}>
              Risk Profile
            </div>
            
            {/* Growth vs Defensive bar */}
            <div style={{ marginBottom: '16px' }}>
              <div style={{
                display: 'flex',
                height: '10px',
                borderRadius: '5px',
                overflow: 'hidden',
                marginBottom: '8px'
              }}>
                <div style={{ width: `${growthPercent}%`, backgroundColor: '#F04B23' }} />
                <div style={{ width: `${defensivePercent}%`, backgroundColor: '#16a34a' }} />
                {otherPercent > 0 && <div style={{ width: `${otherPercent}%`, backgroundColor: '#d1d5db' }} />}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px' }}>
                <span style={{ color: '#F04B23', fontWeight: '500' }}>Growth {formatPercent(growthPercent, 1)}</span>
                <span style={{ color: '#16a34a', fontWeight: '500' }}>Defensive {formatPercent(defensivePercent, 1)}</span>
              </div>
            </div>

            {/* Classification Box */}
            <div style={{
              backgroundColor: '#f9fafb',
              borderRadius: '8px',
              padding: '16px',
              textAlign: 'center',
              border: '1px solid #e5e7eb',
            }}>
              <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '4px' }}>Classification</div>
              <div style={{ fontSize: '20px', fontWeight: '700', color: '#111827' }}>{capitalize(classification)}</div>
              <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '4px' }}>{getRiskLevel(classification)}</div>
            </div>
          </div>

          {/* Key Insights */}
          <div style={{
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            padding: '24px',
            border: '1px solid #e5e7eb',
          }}>
            <div style={{
              fontSize: '11px',
              letterSpacing: '1px',
              textTransform: 'uppercase',
              color: '#6b7280',
              marginBottom: '20px',
              fontWeight: '500'
            }}>
              Key Insights
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
              {displayInsights.map((insight, i) => (
                <div key={i} style={{
                  backgroundColor: '#f9fafb',
                  borderRadius: '10px',
                  padding: '20px',
                  border: '1px solid #e5e7eb',
                }}>
                  <div style={{ 
                    fontSize: '24px', 
                    marginBottom: '12px',
                    color: insight.accent,
                  }}>{insight.icon}</div>
                  <div style={{ fontSize: '15px', fontWeight: '600', color: '#111827', marginBottom: '6px' }}>{insight.title}</div>
                  <div style={{ fontSize: '13px', color: '#6b7280', lineHeight: '1.5' }}>{insight.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <footer style={{
          marginTop: '48px',
          paddingTop: '24px',
          borderTop: '1px solid #e5e7eb',
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
        }}>
          <div style={{ fontSize: '13px', color: '#9ca3af' }}>
             Internal use only
          </div>
        </footer>
      </main>

      {/* Keyframes for spinner */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
        
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

/**
 * Generate display insights based on fund data
 * Returns exactly 3 insights for the UI grid
 */
function generateDisplayInsights({ classification, growthPercent, oneYearDiff, dollarReturn }) {
  const insights = [];
  
  // Insight 1: Strategy classification
  if (classification && classification !== 'unknown') {
    const strategyDescs = {
      defensive: 'Conservative allocation focused on capital preservation.',
      balanced: 'Balanced allocation targeting steady growth.',
      growth: `${growthPercent.toFixed(1)}% growth allocation targeting long-term capital appreciation.`
    };
    insights.push({
      icon: '',
      title: `${capitalize(classification)} Strategy`,
      desc: strategyDescs[classification] || 'Classification determined',
      accent: '#F04B23'
    });
  } else {
    insights.push({
      icon: '📋',
      title: 'Awaiting Data',
      desc: 'Upload allocation report',
      accent: '#6b7280'
    });
  }
  
  // Insight 2: Performance vs benchmark
  if (oneYearDiff !== null) {
    const isOutperforming = oneYearDiff >= 0;
    insights.push({
      icon: '',
      title: isOutperforming ? 'Strong Outperformance' : 'Below Benchmark',
      desc: `${oneYearDiff >= 0 ? '+' : ''}${oneYearDiff.toFixed(2)}% vs benchmark indicates ${isOutperforming ? 'superior fund selection.' : 'room for improvement.'}`,
      accent: isOutperforming ? '#16a34a' : '#dc2626'
    });
  } else {
    insights.push({
      icon: '📈',
      title: 'Benchmark Pending',
      desc: 'Upload performance report',
      accent: '#6b7280'
    });
  }
  
  // Insight 3: Dollar return
  if (dollarReturn !== null) {
    const isPositive = dollarReturn >= 0;
    insights.push({
      icon: '',
      title: isPositive ? 'Capital Growth' : 'Capital Loss',
      desc: `${isPositive ? '+' : ''}${formatCurrencyCompact(dollarReturn)} this period driven by ${isPositive ? 'strong equity market performance.' : 'market conditions.'}`,
      accent: isPositive ? '#16a34a' : '#dc2626'
    });
  } else {
    insights.push({
      icon: '💼',
      title: 'Returns Pending',
      desc: 'Upload performance report',
      accent: '#6b7280'
    });
  }
  
  return insights;
}

/**
 * Darken or lighten a hex color
 */
function adjustColor(hex, amount) {
  const clamp = (num) => Math.min(255, Math.max(0, num));
  
  // Remove # if present
  hex = hex.replace('#', '');
  
  // Parse RGB
  const r = parseInt(hex.substring(0, 2), 16);
  const g = parseInt(hex.substring(2, 4), 16);
  const b = parseInt(hex.substring(4, 6), 16);
  
  // Adjust
  const newR = clamp(r + amount);
  const newG = clamp(g + amount);
  const newB = clamp(b + amount);
  
  // Convert back to hex
  return `#${newR.toString(16).padStart(2, '0')}${newG.toString(16).padStart(2, '0')}${newB.toString(16).padStart(2, '0')}`;
}