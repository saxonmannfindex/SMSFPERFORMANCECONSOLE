/**
 * Value of Advice Component
 * 
 * Displays the calculated "Value of Advice" metric:
 * - If fund UNDERPERFORMS benchmark: Shows potential gain and negative alpha
 * - If fund MEETS/EXCEEDS benchmark: Shows badge and positive/zero alpha
 * 
 * This component handles display logic and triggers PDF generation.
 */

import React, { useState, useEffect } from 'react';
import { Download, TrendingUp, TrendingDown, Award, AlertCircle, X, FileText } from 'lucide-react';

/**
 * Calculate the Value of Advice based on fund performance vs benchmark
 * 
 * @param {Object} fund - The fund model object
 * @returns {Object} Value of Advice calculation result
 */
export function calculateValueOfAdvice(fund) {
  // Extract required values
  const totalValue = fund?.assetAllocation?.totalValue 
    || fund?.performance?.endingValue 
    || null;
  
  const fundReturn = fund?.performance?.twr?.oneYear ?? null;
  
  const benchmarkReturn = fund?.benchmarkComparison?.oneYear?.benchmarkReturn ?? null;
  
  // Validation - check for missing data
  if (totalValue === null || totalValue <= 0) {
    return {
      valid: false,
      error: 'Missing portfolio value',
      errorDetail: 'Total portfolio value is required to calculate Value of Advice.',
    };
  }
  
  if (fundReturn === null) {
    return {
      valid: false,
      error: 'Missing fund return',
      errorDetail: '1-year time-weighted return is required.',
    };
  }
  
  if (benchmarkReturn === null) {
    return {
      valid: false,
      error: 'Missing benchmark return',
      errorDetail: 'Benchmark comparison data is required.',
    };
  }
  
  // Calculate alpha (fund return - benchmark return)
  const alpha = fundReturn - benchmarkReturn;
  
  // Calculate Value of Advice
  let valueOfAdvice = 0;
  let exceedsBenchmark = false;
  
  if (alpha < 0) {
    // Fund underperforms - calculate potential gain
    valueOfAdvice = totalValue * (Math.abs(alpha) / 100);
    exceedsBenchmark = false;
  } else {
    // Fund meets or exceeds benchmark
    valueOfAdvice = 0;
    exceedsBenchmark = true;
  }
  
  return {
    valid: true,
    totalValue,
    fundReturn,
    benchmarkReturn,
    alpha,
    valueOfAdvice,
    exceedsBenchmark,
    // Additional context
    benchmarkName: fund?.benchmark?.name || 'Benchmark',
    classification: fund?.classification?.classification || 'unknown',
    fundTitle: getFundTitle(fund?.classification?.classification),
    asAtDate: fund?.assetAllocation?.asAtDate || fund?.performance?.period?.end || null,
    // Asset class summary for PDF
    topAssetClasses: getTopAssetClasses(fund?.assetAllocation?.assetClasses, 3),
  };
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
 * Get top N asset classes by value
 */
function getTopAssetClasses(assetClasses, n = 3) {
  if (!Array.isArray(assetClasses) || assetClasses.length === 0) {
    return [];
  }
  
  return [...assetClasses]
    .filter(ac => ac.value && ac.value > 0)
    .sort((a, b) => (b.value || 0) - (a.value || 0))
    .slice(0, n)
    .map(ac => ({
      name: ac.name,
      value: ac.value,
      percent: ac.percent,
    }));
}

/**
 * Format currency as AUD with no decimals
 */
function formatCurrencyAUD(value) {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency: 'AUD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Format percentage with sign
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
  if (!dateStr) return new Date().toLocaleDateString('en-AU', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });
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
 * Value of Advice Modal/Card Component
 */
export default function ValueOfAdviceCard({ fund, voaResult, onClose, onGeneratePDF, isGeneratingPDF }) {
  // Use provided result or calculate
  const result = voaResult || calculateValueOfAdvice(fund);
  
  if (!result.valid) {
    return (
      <div style={{
        backgroundColor: '#ffffff',
        borderRadius: '16px',
        padding: '32px',
        border: '1px solid #fecaca',
        position: 'relative',
        fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
      }}>
        {onClose && (
          <button
            onClick={onClose}
            style={{
              position: 'absolute',
              top: '16px',
              right: '16px',
              backgroundColor: '#f9fafb',
              border: '1px solid #e5e7eb',
              borderRadius: '8px',
              padding: '8px',
              cursor: 'pointer',
              color: '#6b7280',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={18} />
          </button>
        )}
        
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
          <AlertCircle style={{ color: '#dc2626' }} size={24} />
          <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '600', color: '#111827' }}>
            Cannot Calculate Value of Advice
          </h3>
        </div>
        
        <p style={{ color: '#6b7280', margin: 0 }}>
          {result.errorDetail}
        </p>
      </div>
    );
  }
  
  return (
    <div style={{
      backgroundColor: '#ffffff',
      borderRadius: '16px',
      overflow: 'hidden',
      position: 'relative',
      fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
      border: '1px solid #e5e7eb',
    }}>
      {/* Orange Header */}
      <div style={{
        backgroundColor: '#F04B23',
        padding: '20px 32px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '10px',
            backgroundColor: 'rgba(255,255,255,0.2)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}>
            {result.exceedsBenchmark 
              ? <Award style={{ color: '#ffffff' }} size={22} />
              : <TrendingUp style={{ color: '#ffffff' }} size={22} />
            }
          </div>
          <div>
            <h3 style={{ margin: 0, fontSize: '18px', fontWeight: '600', color: '#ffffff' }}>
              Value of Advice Report
            </h3>
            <p style={{ margin: 0, fontSize: '12px', color: 'rgba(255,255,255,0.8)' }}>
              As of {formatDate(result.asAtDate)}
            </p>
          </div>
        </div>
        {onClose && (
          <button
            onClick={onClose}
            style={{
              backgroundColor: 'rgba(255,255,255,0.2)',
              border: 'none',
              borderRadius: '8px',
              padding: '8px',
              cursor: 'pointer',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Card Body */}
      <div style={{ padding: '24px 32px 32px' }}>
        {/* Main Result */}
        {result.exceedsBenchmark ? (
          <div style={{
            backgroundColor: '#f0fdf4',
            borderRadius: '12px',
            padding: '24px',
            textAlign: 'center',
            marginBottom: '24px',
            border: '1px solid #bbf7d0',
          }}>
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: '#dcfce7',
              padding: '8px 16px',
              borderRadius: '20px',
              marginBottom: '12px',
            }}>
              <Award size={18} style={{ color: '#16a34a' }} />
              <span style={{ color: '#16a34a', fontWeight: '600', fontSize: '14px' }}>
                Fund Exceeds Benchmark
              </span>
            </div>
            <p style={{ 
              color: '#374151', 
              margin: 0,
              fontSize: '14px',
            }}>
              Your fund is outperforming the {result.benchmarkName} by{' '}
              <strong style={{ color: '#16a34a' }}>{formatPercent(result.alpha, 2, true)}</strong>
            </p>
          </div>
        ) : (
          <div style={{
            backgroundColor: '#fef3e2',
            borderRadius: '12px',
            padding: '24px',
            textAlign: 'center',
            marginBottom: '24px',
            border: '1px solid #fed7aa',
          }}>
            <div style={{ 
              fontSize: '11px', 
              letterSpacing: '1px', 
              textTransform: 'uppercase',
              color: '#c2410c',
              marginBottom: '8px',
              fontWeight: '500',
            }}>
              Potential Value of Professional Advice
            </div>
            <div style={{
              fontSize: '42px',
              fontWeight: '700',
              color: '#F04B23',
              lineHeight: 1,
            }}>
              {formatCurrencyAUD(result.valueOfAdvice)}
            </div>
            <p style={{ 
              color: '#6b7280', 
              margin: '12px 0 0 0',
              fontSize: '13px',
            }}>
              Estimated annual improvement with adviser-managed portfolio
            </p>
          </div>
        )}
        
        {/* Comparison Table */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '12px',
          marginBottom: '24px',
        }}>
          <div style={{
            backgroundColor: '#f9fafb',
            borderRadius: '10px',
            padding: '16px',
            textAlign: 'center',
            border: '1px solid #e5e7eb',
          }}>
            <div style={{ fontSize: '11px', color: '#6b7280', marginBottom: '6px', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Fund Return (1Y)
            </div>
            <div style={{ 
              fontSize: '22px', 
              fontWeight: '700',
              color: result.fundReturn >= 0 ? '#16a34a' : '#dc2626',
            }}>
              {formatPercent(result.fundReturn, 2, result.fundReturn >= 0)}
            </div>
          </div>
          
          <div style={{
            backgroundColor: '#f9fafb',
            borderRadius: '10px',
            padding: '16px',
            textAlign: 'center',
            border: '1px solid #e5e7eb',
          }}>
            <div style={{ fontSize: '11px', color: '#6b7280', marginBottom: '6px', fontWeight: '500', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Benchmark Return
            </div>
            <div style={{ fontSize: '22px', fontWeight: '700', color: '#374151' }}>
              {formatPercent(result.benchmarkReturn, 2)}
            </div>
          </div>
          
          <div style={{
            backgroundColor: result.alpha >= 0 ? '#f0fdf4' : '#fef2f2',
            borderRadius: '10px',
            padding: '16px',
            textAlign: 'center',
            border: result.alpha >= 0 ? '1px solid #bbf7d0' : '1px solid #fecaca',
          }}>
            <div style={{ 
              fontSize: '11px', 
              color: result.alpha >= 0 ? '#16a34a' : '#dc2626', 
              marginBottom: '6px',
              fontWeight: '500',
              textTransform: 'uppercase',
              letterSpacing: '0.5px',
            }}>
              Alpha
            </div>
            <div style={{ 
              fontSize: '22px', 
              fontWeight: '700',
              color: result.alpha >= 0 ? '#16a34a' : '#dc2626',
            }}>
              {formatPercent(result.alpha, 2, true)}
            </div>
          </div>
        </div>
        
        {/* Assumptions */}
        <div style={{
          backgroundColor: '#f9fafb',
          borderRadius: '10px',
          padding: '16px',
          marginBottom: '24px',
          border: '1px solid #e5e7eb',
        }}>
          <div style={{ 
            fontSize: '11px', 
            letterSpacing: '0.5px', 
            textTransform: 'uppercase',
            color: '#6b7280',
            marginBottom: '10px',
            fontWeight: '500',
          }}>
            Calculation Basis
          </div>
          <ul style={{ 
            margin: 0, 
            paddingLeft: '18px',
            fontSize: '13px',
            color: '#374151',
            lineHeight: 1.7,
          }}>
            <li>Portfolio Value: {formatCurrencyAUD(result.totalValue)}</li>
            <li>Benchmark: {result.benchmarkName}</li>
            <li>Classification: {result.classification.charAt(0).toUpperCase() + result.classification.slice(1)}</li>
            <li>Period: 1 Year Time-Weighted Return</li>
          </ul>
        </div>
        
        {/* Generate PDF Button */}
        <button
          onClick={onGeneratePDF}
          disabled={isGeneratingPDF}
          style={{
            width: '100%',
            padding: '14px 24px',
            backgroundColor: isGeneratingPDF ? '#f3f4f6' : '#F04B23',
            border: 'none',
            borderRadius: '10px',
            color: isGeneratingPDF ? '#9ca3af' : '#ffffff',
            fontSize: '15px',
            fontWeight: '600',
            cursor: isGeneratingPDF ? 'wait' : 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            transition: 'all 0.15s ease',
          }}
        >
          {isGeneratingPDF ? (
            <>
              <div style={{
                width: '18px',
                height: '18px',
                border: '2px solid #d1d5db',
                borderTopColor: '#6b7280',
                borderRadius: '50%',
                animation: 'spin 1s linear infinite',
              }} />
              Generating PDF...
            </>
          ) : (
            <>
              <Download size={18} />
              Download PDF Report
            </>
          )}
        </button>
        
        {/* Disclaimer */}
        <p style={{
          fontSize: '11px',
          color: '#9ca3af',
          textAlign: 'center',
          marginTop: '16px',
          marginBottom: 0,
          lineHeight: 1.5,
        }}>
          This is a hypothetical analysis only. Not financial advice. 
          Past performance is not indicative of future results.
        </p>
      </div>
      
      {/* Spinner animation */}
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

/**
 * Compact inline badge for showing VOA status
 */
export function ValueOfAdviceBadge({ fund }) {
  const result = calculateValueOfAdvice(fund);
  
  if (!result.valid) {
    return null;
  }
  
  if (result.exceedsBenchmark) {
    return (
      <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        backgroundColor: '#f0fdf4',
        color: '#16a34a',
        padding: '6px 12px',
        borderRadius: '20px',
        fontSize: '12px',
        fontWeight: '600',
        border: '1px solid #bbf7d0',
      }}>
        <Award size={14} />
        Exceeds Benchmark
      </span>
    );
  }
  
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: '6px',
      backgroundColor: '#fef3e2',
      color: '#c2410c',
      padding: '6px 12px',
      borderRadius: '20px',
      fontSize: '12px',
      fontWeight: '600',
      border: '1px solid #fed7aa',
    }}>
      <TrendingUp size={14} />
      VOA: {formatCurrencyAUD(result.valueOfAdvice)}
    </span>
  );
}