import React, { useState, useCallback } from 'react';
import DropZone from './DropZone.jsx';
import { extractTextFromPDF } from '../utils/pdfParser.js';
import { parseReport, identifyReportType } from '../parsers/reportRegistry.js';
import { FileText, Upload } from 'lucide-react';

const STEPS = [
  {
    id: 1,
    key: 'performance',
    title: 'Investment Movement & Returns',
    description: 'Upload the standard Class Investment Movement & Returns report.',
    expectedType: 'performance',
  },
  {
    id: 2,
    key: 'asset_allocation',
    title: 'Asset Allocation Report',
    description: 'Upload the Class Asset Allocation report to categorize fund investments.',
    expectedType: 'asset_allocation',
  },
];

export default function UploadWizard({ onComplete, onPartialData }) {
  const [currentStep, setCurrentStep] = useState(1);
  const [uploadStatus, setUploadStatus] = useState({
    asset_allocation: 'idle',
    performance: 'idle',
  });
  const [parsedData, setParsedData] = useState({
    asset_allocation: null,
    performance: null,
  });
  const [errors, setErrors] = useState({
    asset_allocation: null,
    performance: null,
  });

  const handleFileUpload = useCallback(async (file, error, stepKey) => {
    if (error) {
      setErrors(prev => ({ ...prev, [stepKey]: error }));
      setUploadStatus(prev => ({ ...prev, [stepKey]: 'error' }));
      return;
    }

    if (!file) return;

    setUploadStatus(prev => ({ ...prev, [stepKey]: 'processing' }));
    setErrors(prev => ({ ...prev, [stepKey]: null }));

    try {
      console.log(`[UploadWizard] Extracting text from ${file.name}...`);
      const extractedPdf = await extractTextFromPDF(file);
      
      if (!extractedPdf.fullText || extractedPdf.fullText.length < 100) {
        throw new Error('Could not extract text from PDF. The file may be image-based or corrupted.');
      }

      const identification = identifyReportType(extractedPdf.fullText);
      console.log(`[UploadWizard] Identified as: ${identification?.type || 'unknown'}`);

      const step = STEPS.find(s => s.key === stepKey);
      if (identification?.type !== step.expectedType) {
        const expectedName = step.title;
        const actualName = identification?.name || 'Unknown report type';
        throw new Error(
          `This appears to be a ${actualName}. Please upload a ${expectedName} for this step.`
        );
      }

      const parsed = await parseReport(extractedPdf);
      console.log(`[UploadWizard] Parsed ${stepKey}:`, parsed);

      const newParsedData = { ...parsedData, [stepKey]: parsed.data };
      setParsedData(newParsedData);
      setUploadStatus(prev => ({ ...prev, [stepKey]: 'success' }));

      if (onPartialData) {
        onPartialData(stepKey, parsed.data);
      }

      if (currentStep < STEPS.length) {
        setTimeout(() => setCurrentStep(currentStep + 1), 500);
      }

      if (stepKey === 'performance' && newParsedData.asset_allocation) {
        if (onComplete) {
          onComplete(newParsedData);
        }
      } else if (stepKey === 'asset_allocation' && newParsedData.performance) {
        if (onComplete) {
          onComplete(newParsedData);
        }
      }

    } catch (err) {
      console.error(`[UploadWizard] Error processing ${stepKey}:`, err);
      setErrors(prev => ({ ...prev, [stepKey]: err.message }));
      setUploadStatus(prev => ({ ...prev, [stepKey]: 'error' }));
    }
  }, [currentStep, parsedData, onComplete, onPartialData]);

  const handleReset = useCallback((stepKey) => {
    setParsedData(prev => ({ ...prev, [stepKey]: null }));
    setUploadStatus(prev => ({ ...prev, [stepKey]: null }));
    setErrors(prev => ({ ...prev, [stepKey]: null }));
  }, []);

  const isComplete = parsedData.asset_allocation && parsedData.performance;

  return (
    <div
      style={{
        border: '1px solid #e8eaed',
        borderRadius: '10px',
        backgroundColor: '#f0eeeeff',
        overflow: 'hidden',
      }}
    >
      {STEPS.map((step, index) => (
        <UploadRow
          key={step.key}
          step={step}
          status={uploadStatus[step.key]}
          error={errors[step.key]}
          parsedData={parsedData[step.key]}
          onFileUpload={(file, error) => handleFileUpload(file, error, step.key)}
          onReset={() => handleReset(step.key)}
          isLast={index === STEPS.length - 1}
        />
      ))}
    </div>
  );
}

function UploadRow({ step, status, error, parsedData, onFileUpload, onReset, isLast }) {
  const isComplete = status === 'success';
  const hasError = status === 'error';
  const isProcessing = status === 'processing';
  
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      onFileUpload(file, null);
    }
  };

  return (
    <div 
      style={{ 
        backgroundColor: '#fefdfdff',
        padding: '30px 24px',
        minHeight: '88px',
        borderBottom: isLast ? 'none' : '1px solid #f0f1f3',
        display: 'flex',
        alignItems: 'center',
      }}
    >
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        width: '100%',
      }}>
        {/* Left side - Icon and text */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {/* Document icon box */}
          <div 
            style={{ 
              width: '44px', 
              height: '44px', 
              borderRadius: '8px',
              backgroundColor: '#f9fafb',
              border: '1px solid #e8eaed',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <FileText style={{ width: '20px', height: '20px', color: '#9ca3af' }} strokeWidth={1.5} />
          </div>
          <div>
            <h3 
              style={{ 
                fontSize: '15px', 
                fontWeight: 600, 
                lineHeight: 1.4,
                marginBottom: '4px',
                color: '#1a1a1a',
                margin: 0,
              }}
            >
              {step.title}
            </h3>
            <p 
              style={{ 
                fontSize: '14px', 
                fontWeight: 400, 
                lineHeight: 1.5,
                maxWidth: '440px',
                color: '#6b7280',
                margin: 0,
                marginTop: '2px',
              }}
            >
              {step.description}
            </p>
            {hasError && error && (
              <p 
                style={{ 
                  fontSize: '13px', 
                  marginTop: '8px',
                  color: '#ef4444',
                  margin: 0,
                  marginTop: '6px',
                }}
              >
                {error}
              </p>
            )}
            {isComplete && (
              <p 
                style={{ 
                  fontSize: '13px', 
                  marginTop: '8px',
                  color: '#10b981',
                  margin: 0,
                  marginTop: '6px',
                }}
              >
                ✓ File uploaded successfully
              </p>
            )}
          </div>
        </div>

        {/* Right side - Button */}
        <div style={{ flexShrink: 0, marginLeft: '24px' }}>
          {isProcessing ? (
            <div 
              style={{ 
                fontSize: '14px', 
                padding: '10px 16px',
                color: '#6b7280',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
              }}
            >
              <svg style={{ width: '16px', height: '16px', animation: 'spin 1s linear infinite' }} fill="none" viewBox="0 0 24 24">
                <circle style={{ opacity: 0.25 }} cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path style={{ opacity: 0.75 }} fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Processing...
            </div>
          ) : isComplete ? (
            <button
              onClick={onReset}
              style={{ 
                fontSize: '14px', 
                fontWeight: 500,
                padding: '10px 16px',
                borderRadius: '8px',
                backgroundColor: '#ffffff',
                border: '1px solid #e5e7eb',
                color: '#374151',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                transition: 'background-color 0.15s ease',
              }}
            >
              <Upload style={{ width: '16px', height: '16px' }} />
              Replace File
            </button>
          ) : (
            <label style={{ cursor: 'pointer' }}>
              <input
                type="file"
                accept="application/pdf,.csv,.xlsx"
                onChange={handleFileChange}
                style={{ display: 'none' }}
              />
              <span 
                style={{ 
                  fontSize: '14px', 
                  fontWeight: 500,
                  padding: '10px 16px',
                  borderRadius: '8px',
                  backgroundColor: '#ffffff',
                  border: '1px solid #e5e7eb',
                  color: '#374151',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  cursor: 'pointer',
                  transition: 'background-color 0.15s ease',
                }}
              >
                <Upload style={{ width: '16px', height: '16px' }} />
                Select File
              </span>
            </label>
          )}
        </div>
      </div>
      
      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}