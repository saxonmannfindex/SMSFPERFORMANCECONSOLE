/**
 * SMSF Intelligence Platform - Main Application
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
import { FileText, RefreshCw, Download, ChevronDown, ChevronUp, CheckCircle } from 'lucide-react';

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
  const [storedParsedData, setStoredParsedData] = useState(null); // Store parsed data for re-run


  // Handle complete data from upload wizard
 
  const handleUploadComplete = useCallback((parsedData) => {
    // Store the parsed data for potential re-run
    setStoredParsedData(parsedData);
    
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
  
  // Re-run analysis using already-uploaded parsed data
  const handleRerunAnalysis = useCallback(() => {
    if (!storedParsedData) {
      console.log('[App] No stored parsed data to re-run analysis');
      return;
    }
    
    console.log('[App] Re-running analysis with stored data');
    
    // Re-create the fund model (this will re-run analyzeFund internally)
    const fundId = generateFundId(storedParsedData);
    
    const fundModel = createFundModel(fundId, {
      assetAllocation: storedParsedData.asset_allocation,
      performance: storedParsedData.performance,
    });

    if (fundModel.assetAllocation?.assetClasses?.length) {
      fundModel.classification = classifyGrowthDefensive(
        fundModel.assetAllocation.assetClasses
      );
    }

    const validationResult = validateFundModel(fundModel);
    
    // Update the fund model with fresh timestamp
    fundModel.lastUpdated = new Date().toISOString();

    setFund(fundModel);
    setValidation(validationResult);
  }, [storedParsedData]);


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
    setStoredParsedData(null); // Clear stored data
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
          setStoredParsedData(null);
        }}
        onRerunAnalysis={handleRerunAnalysis}
      />
    );
  }
  return (
    <div style={{ minHeight: '100vh', backgroundColor: '#f5f6f8' }}>
      {/* Header */}
      <header style={{ 
        backgroundColor: '#F04B23', 
        height: '56px',
        display: 'flex',
        alignItems: 'center',
        paddingLeft: '24px',
        paddingRight: '24px',
      }}>
        <div style={{ maxWidth: '960px', width: '100%', margin: '0 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <CheckCircle style={{ width: '20px', height: '20px', color: '#ffffff' }} strokeWidth={2} />
            <span style={{ color: '#ffffff', fontWeight: 500, fontSize: '15px' }}>SMSF Performance Console</span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main style={{ 
        maxWidth: '960px', 
        margin: '0 auto', 
        padding: '40px 24px 80px',
      }}>
        {/* Main Card */}
        <div style={{
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          border: '1px solid #e8eaed',
          boxShadow: '0 1px 3px rgba(249, 249, 249, 0.04)',
          padding: '32px',
        }}>
          {/* Page Title */}
          <h1 style={{ 
            fontSize: '28px', 
            fontWeight: 600, 
            color: '#1a1a1a',
            margin: 0,
            marginBottom: '8px',
          }}>
            SMSF Performance Analysis
          </h1>
          <p style={{ 
            fontSize: '15px', 
            color: '#6b7280',
            margin: 0,
            marginBottom: '28px',
          }}>
            Upload Class reports to analyse fund performance and asset allocation.
          </p>

          {/* Upload Wizard */}
          <UploadWizard
            onComplete={handleUploadComplete}
            onPartialData={handlePartialData}
          />

          {/* Footer/Status Section */}
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            borderTop: '1px solid #f0f1f3',
            marginTop: '24px',
            paddingTop: '16px',
          }}>
            <span style={{ fontSize: '13px', color: '#9ca3af' }}>
              Supported formats: PDF, CSV, XLSX
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ 
                width: '8px', 
                height: '8px', 
                backgroundColor: '#22c55e', 
                borderRadius: '50%',
              }}></span>
              <span style={{ fontSize: '13px', color: '#6b7280' }}>
                System Operational
              </span>
            </div>
          </div>
        </div>

        {/* Page Footer */}
        <div style={{ 
          textAlign: 'center', 
          marginTop: '32px',
          fontSize: '13px',
          color: '#9ca3af',
        }}>
          © 2024 Financial Services Group. Internal use only.
        </div>
      </main>
    </div>
  );
}