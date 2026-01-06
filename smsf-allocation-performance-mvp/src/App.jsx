/**
 * SMSF Performance Console - Main Application
 * 
 * This is the main application component that orchestrates:
 * 1. PDF upload wizard (two-step flow)
 * 2. Fund analysis and display
 * 3. Classification and benchmark comparison
 * 
 * UI FLOW CHOICE: Option A (Two-Step Upload)
 * Reasoning:
 * - Clearer user experience - users know exactly what to upload at each step
 * - Better error handling - can validate each report type independently
 * - Partial results visible after first upload
 * - Simpler implementation with explicit type expectations per step
 * - No risk of auto-detection misidentifying report types
 */



import FinancialDashboard from './components/Dashboard.jsx';

import React, { useState, useCallback } from 'react';
import { FileText, RefreshCw, Download, ChevronDown, ChevronUp, Shield, CheckCircle } from 'lucide-react';

import UploadWizard from './components/UploadWizard.jsx';
import FundSummary from './components/FundSummary.jsx';
import PerformanceAnalysis from './components/PerformanceAnalysis.jsx';
import Insights, { PerformanceScoreCard } from './components/Insights.jsx';

import { createFundModel, generateFundId, validateFundModel } from './engines/fundModel.js';
import { getClassificationStyle } from './engines/performanceEngine.js';
import { classifyGrowthDefensive } from './engines/classificationEngine.js';

export default function App() {
  // ✅ ALL hooks go here
  const [fund, setFund] = useState(null);
  const [validation, setValidation] = useState(null);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [showJson, setShowJson] = useState(false);
  const [presentationMode, setPresentationMode] = useState(false);


  // Handle complete data from upload wizard
 
  const handleUploadComplete = useCallback((parsedData) => {
    const fundId = generateFundId(parsedData);

    const fundModel = createFundModel(fundId, {
      assetAllocation: parsedData.asset_allocation,
      performance: parsedData.performance,
    });

    if (fundModel.assetAllocation?.assetClasses?.length) {
      fundModel.classification = classifyGrowthDefensive(
        fundModel.assetAllocation.assetClasses
      );
    }

    const validationResult = validateFundModel(fundModel);

    setFund(fundModel);
    setValidation(validationResult);

    if (validationResult.isComplete) {
      setIsCollapsed(true);
      setPresentationMode(true); // ✅ just set state
    }
  }, []);


  // Handle partial data (after first report upload)
  const handlePartialData = useCallback((reportType, data) => {
    console.log(`[App] Partial data received: ${reportType}`);
    
    // Create partial model for preview
    const fundId = generateFundId({ [reportType]: data });
    const partialModel = createFundModel(fundId, {
      assetAllocation: reportType === 'asset_allocation' ? data : null,
      performance: reportType === 'performance' ? data : null,
    });
    
    const validationResult = validateFundModel(partialModel);
    
    setFund(partialModel);
    setValidation(validationResult);
  }, []);

  // Reset application state
  const handleReset = useCallback(() => {
    setFund(null);
    setValidation(null);
    setIsCollapsed(false);
    setShowJson(false);
  }, []);

  // Export JSON data
  const handleExportJson = useCallback(() => {

    if (!fund) return;
    
    const dataStr = JSON.stringify(fund, null, 2);
    const blob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `fund-analysis-${fund.fundId}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [fund]);

  const classStyle = fund ? getClassificationStyle(fund.classification?.classification) : null;

  // ✅ STEP 4: Full-screen presentation mode
  if (presentationMode && fund && validation?.isComplete) {
    return (
      <FinancialDashboard
        fund={fund}
        onReset={() => {
          setPresentationMode(false);
          setFund(null);
          setValidation(null);
          setIsCollapsed(false);
          setShowJson(false);
        }}
      />
    );
  }
  
  return (
    <div className="min-h-screen bg-[#FFFFFF]">
      {/* Header - Findex Orange - Thicker banner */}
      <header 
        className="bg-[#F04B23] flex items-center px-20"
        style={{ height: '70px' }}
      >
        <div className="max-w-8xl w-full mx-auto">
          <div className="flex items-center justify-center gap-2">
            <CheckCircle className="w-6 h-6 text-white" strokeWidth={2} />
            <span className="text-white font-medium text-[28px] tracking-tight">SMSF Performance Console</span>
          </div>
        </div>
      </header>

      {/* Main Content - with exact spacing */}
      <main style={{ paddingTop: '100px', paddingLeft: '24px', paddingRight: '24px', paddingBottom: '80px' }}>
        <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
          {/* Main Card */}
          <div 
            className="bg-white border border-gray-200"
            style={{ 
              borderRadius: '12px', 
              boxShadow: '0 1px 3px 0 rgba(0, 0, 0, 0.05), 0 1px 2px -1px rgba(0, 0, 0, 0.05)',
              padding: '32px'
            }}
          >
            {/* Page Title */}
            <h1 
              className="text-gray-900"
              style={{ 
                fontSize: '30px', 
                fontWeight: 700, 
                lineHeight: 1.25,
                marginBottom: '12px'
              }}
            >
              SMSF Performance Analysis
            </h1>
            <p 
              className="text-gray-500"
              style={{ 
                fontSize: '15px', 
                fontWeight: 400, 
                lineHeight: 1.5,
                marginBottom: '30px'
              }}
            >
              Upload Class reports to analyse fund performance and asset allocation.
            </p>

            {/* Upload Sections */}
            <UploadWizard
              onComplete={handleUploadComplete}
              onPartialData={handlePartialData}
            />

            {/* Footer/Status Section */}
            <div 
              className="flex items-center justify-between border-t border-gray-100"
              style={{ marginTop: '28px', paddingTop: '20px' }}
            >
              <span 
                className="text-gray-400"
                style={{ fontSize: '13px', fontWeight: 400 }}
              >
                Supported formats: PDF
              </span>
              <div className="flex items-center gap-2">
                <span 
                  className="bg-emerald-500 rounded-full"
                  style={{ width: '8px', height: '8px' }}
                ></span>
                <span 
                  className="text-gray-500"
                  style={{ fontSize: '13px', fontWeight: 400 }}
                >
                 
                </span>
              </div>
            </div>
          </div>

          {/* Page Footer */}
          <div 
            className="text-center text-gray-400"
            style={{ marginTop: '32px', fontSize: '13px' }}
          >
            Internal use only.
          </div>
        </div>
      </main>
    </div>
  );
}